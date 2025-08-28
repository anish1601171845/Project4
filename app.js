// app.js
import { initializeApp } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-app.js";
import {
  getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/9.23.0/firebase-auth.js";
import {
  getFirestore, collection, addDoc, query, where, getDocs, doc, updateDoc, onSnapshot
} from "https://www.gstatic.com/firebasejs/9.23.0/firebase-firestore.js";

// ---------- Firebase config (your provided project) ----------
const firebaseConfig = {
  apiKey: "AIzaSyBUNRHnAO4jjGCCBMe0G7Z9MwF94r9YkcQ",
  authDomain: "e-bus-management-8b539.firebaseapp.com",
  projectId: "e-bus-management-8b539",
  storageBucket: "e-bus-management-8b539.firebasestorage.app",
  messagingSenderId: "840144265426",
  appId: "1:840144265426:web:c36a19703987156f87cd0b",
  measurementId: "G-ZPTB2RVM44"
};
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// small helper
function say(msg){ alert(msg); }

// ---------- AUTH: Register ----------
const registerForm = document.getElementById('registerForm');
if(registerForm){
  registerForm.addEventListener('submit', async (e)=>{
    e.preventDefault();
    const firstName = document.getElementById('firstName').value.trim();
    const lastName = document.getElementById('lastName').value.trim();
    const email = document.getElementById('registerEmail').value.trim();
    const password = document.getElementById('registerPassword').value;
    try{
      await createUserWithEmailAndPassword(auth, email, password);
      // store basic profile
      await addDoc(collection(db,'users'), { firstName, lastName, email, role:'user', createdAt: Date.now() });
      say('Registered successfully');
      window.location.href = 'index.html';
    }catch(err){ say(err.message); }
  });
}

// ---------- AUTH: Login ----------
const loginForm = document.getElementById('loginForm');
if(loginForm){
  loginForm.addEventListener('submit', async (e)=>{
    e.preventDefault();
    const email = document.getElementById('loginEmail').value.trim();
    const password = document.getElementById('loginPassword').value;
    try{
      await signInWithEmailAndPassword(auth, email, password);
      say('Login successful');
      // naive redirect by checking email substring - update with roles later
      if(email.includes('admin')) window.location.href='admin.html';
      else if(email.includes('driver')) window.location.href='driver.html';
      else window.location.href='user.html';
    }catch(err){ say(err.message); }
  });
}

// ---------- Logout (exists on all pages) ----------
const logoutBtn = document.getElementById('logoutBtn');
if(logoutBtn){
  logoutBtn.addEventListener('click', async (e)=>{
    e.preventDefault();
    try{ await signOut(auth); say('Logged out'); window.location.href='index.html'; }
    catch(err){ say(err.message); }
  });
}

// ---------- ADMIN: create driver (client-side) ----------
const createDriverForm = document.getElementById('createDriverForm');
if(createDriverForm){
  createDriverForm.addEventListener('submit', async (e)=>{
    e.preventDefault();
    const email = document.getElementById('driverEmail').value.trim();
    const password = document.getElementById('driverPassword').value;
    try{
      // Note: creating accounts in client is not secure for production admin tasks
      await createUserWithEmailAndPassword(auth, email, password);
      await addDoc(collection(db,'drivers'), { email, createdAt: Date.now() });
      say('Driver account created (client-side).');
      createDriverForm.reset();
    }catch(err){ say(err.message); }
  });
}

// show drivers list on admin page
const driversListDiv = document.getElementById('driversList');
if(driversListDiv){
  (async ()=>{
    try{
      const snap = await getDocs(collection(db,'drivers'));
      driversListDiv.innerHTML = '';
      snap.forEach(d => {
        const p = document.createElement('p');
        p.textContent = d.data().email;
        driversListDiv.appendChild(p);
      });
    }catch(err){ driversListDiv.textContent = err.message; }
  })();
}

// ---------- DRIVER: Post bus + start/stop real-time tracking ----------
let currentBusId = null;
let geoWatchId = null;

const busInfoForm = document.getElementById('busInfoForm');
if(busInfoForm){
  busInfoForm.addEventListener('submit', async (e)=>{
    e.preventDefault();
    const busName = document.getElementById('busName').value.trim();
    const busType = document.getElementById('busType').value.trim();
    const contact = document.getElementById('contact').value.trim();
    const route = document.getElementById('route').value.trim();
    try{
      const user = auth.currentUser;
      if(!user) { say('Please login first (driver).'); return; }
      const docRef = await addDoc(collection(db,'buses'), {
        busName, busType, contact, route, lat: 0, lng: 0,
        driverId: user.uid, status: 'Offline', createdAt: Date.now()
      });
      currentBusId = docRef.id;
      const p = document.getElementById('currentBusIdP'); if(p) p.textContent = `Bus ID: ${currentBusId}`;
      say('Bus posted. Click Start/Stop Sharing to share live location.');
      busInfoForm.reset();
    }catch(err){ say(err.message); }
  });
}

const shareLocationBtn = document.getElementById('shareLocationBtn');
if(shareLocationBtn){
  shareLocationBtn.addEventListener('click', async ()=>{
    if(!currentBusId){ say('Post bus info first'); return; }
    if(!('geolocation' in navigator)){ say('Geolocation not supported'); return; }

    // toggle sharing
    if(shareLocationBtn.dataset.sharing === 'true'){
      navigator.geolocation.clearWatch(geoWatchId);
      shareLocationBtn.dataset.sharing = 'false';
      shareLocationBtn.textContent = 'Start/Stop Sharing';
      try{ await updateDoc(doc(db,'buses',currentBusId), { status: 'Offline' }); }catch(e){}
      return;
    }

    shareLocationBtn.dataset.sharing = 'true';
    shareLocationBtn.textContent = 'Sharing... (click to stop)';

    geoWatchId = navigator.geolocation.watchPosition(async (pos)=>{
      const lat = pos.coords.latitude;
      const lng = pos.coords.longitude;
      const geoStatus = document.getElementById('geoStatus'); if(geoStatus) geoStatus.textContent = `Lat:${lat.toFixed(5)} Lng:${lng.toFixed(5)}`;
      try{
        await updateDoc(doc(db,'buses',currentBusId), {
          lat, lng, status: 'Active', updatedAt: Date.now()
        });
      }catch(err){ console.error('update error', err); }
    }, (err) => {
      console.error('geo error', err);
      const geoStatus = document.getElementById('geoStatus'); if(geoStatus) geoStatus.textContent = `GPS error: ${err.message}`;
    }, { enableHighAccuracy: true, maximumAge: 0 });
  });
}

// ---------- USER: Search buses by route ----------
const searchBusForm = document.getElementById('searchBusForm');
if(searchBusForm){
  searchBusForm.addEventListener('submit', async (e)=>{
    e.preventDefault();
    const source = document.getElementById('source').value.trim();
    const destination = document.getElementById('destination').value.trim();
    const routeStr = `${source}-${destination}`;
    try{
      const q = query(collection(db,'buses'), where('route','==', routeStr));
      const snap = await getDocs(q);
      const busResults = document.getElementById('busResults'); busResults.innerHTML = '';
      if(snap.empty) busResults.innerHTML = '<p>No buses found on this route.</p>';
      snap.forEach(d=>{
        const b = d.data();
        const p = document.createElement('p');
        p.innerHTML = `<strong>${b.busName}</strong> | ${b.busType} | ${b.contact} <br> Route: ${b.route} <br> Status: ${b.status ? b.status : 'Unknown'}`;
        busResults.appendChild(p);
      });
    }catch(err){ say(err.message); }
  });
}

// ---------- USER: Live map (onSnapshot) ----------
const mapDiv = document.getElementById('map');
if(mapDiv){
  // init leaflet map
  const map = L.map('map').setView([17.385, 78.4867], 12); // default to Hyderabad
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '© OpenStreetMap contributors'
  }).addTo(map);

  const markers = {};

  onSnapshot(collection(db,'buses'), (snapshot) => {
    snapshot.docChanges().forEach(change => {
      const id = change.doc.id;
      const data = change.doc.data();
      if(typeof data.lat !== 'number' || typeof data.lng !== 'number') return; // skip if no coords yet
      if(change.type === 'added' || change.type === 'modified'){
        if(markers[id]){
          markers[id].setLatLng([data.lat, data.lng]);
          markers[id].getPopup().setContent(`<strong>${data.busName}</strong><br>${data.busType}<br>${data.contact}<br>Status: ${data.status}`);
        } else {
          markers[id] = L.marker([data.lat, data.lng]).addTo(map)
            .bindPopup(`<strong>${data.busName}</strong><br>${data.busType}<br>${data.contact}<br>Status: ${data.status}`);
        }
      }
      if(change.type === 'removed' && markers[id]) {
        map.removeLayer(markers[id]);
        delete markers[id];
      }
    });
  });
}

// optional: observe auth state (can be used to auto-fill driverUID etc.)
onAuthStateChanged(auth, user => {
  // future: fetch role from users collection and redirect accordingly
});
