const r = await fetch('http://localhost:5000/api/health');
const d = await r.json();
console.log('HEALTH_RESULT:', d);
