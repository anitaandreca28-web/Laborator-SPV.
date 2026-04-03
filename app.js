const http = require('http');
const url = require('url');
const { MongoClient, ObjectId } = require('mongodb');

// Link-ul tau de conexiune verificat din imaginile trimise
const MONGO_URI = "mongodb+srv://anitaandreca28_db_user:Px4vAM4mjlJgCokH@cluster0.mlztw9j.mongodb.net/LaboratorSPV?retryWrites=true&w=majority";
const PORT = process.env.PORT || 3001;

let db;
async function connectDB() {
    try {
        const client = new MongoClient(MONGO_URI);
        await client.connect();
        db = client.db("LaboratorSPV");
        console.log("Conectat la MongoDB!");
    } catch(e) { console.error("Eroare DB:", e); }
}
connectDB();

const server = http.createServer(async (req, res) => {
    const parsedUrl = url.parse(req.url, true);

    // API pentru adaugare produs (folosit de butonul de scanare)
    if (req.method === 'POST' && parsedUrl.pathname === '/api/add') {
        let body = '';
        req.on('data', chunk => body += chunk);
        req.on('end', async () => {
            try {
                const info = JSON.parse(body);
                const col = db.collection("stocuri");
                await col.insertOne({
                    denumire: info.produs,
                    cod: info.cod || "-",
                    bucati: parseInt(info.bucati) || 1,
                    data_scan: new Date().toLocaleDateString('ro-RO')
                });
                res.end(JSON.stringify({ success: true }));
            } catch (e) { res.end(JSON.stringify({ success: false })); }
        });
        return;
    }

    // Preluare produse din baza de date
    let produse = [];
    try {
        produse = await db.collection("stocuri").find().toArray();
    } catch(e) { console.log("Inca nu exista produse."); }

    // Interfata vizuala
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(`
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Laborator SPV</title>
    <script src="https://unpkg.com/html5-qrcode"></script>
    <style>
        body { font-family: sans-serif; margin: 0; background: #f8fafc; padding: 20px; }
        header { background: #38bdf8; color: white; padding: 15px; border-radius: 10px; margin-bottom: 20px; text-align: center; font-weight: bold; }
        table { width: 100%; border-collapse: collapse; background: white; border-radius: 10px; overflow: hidden; box-shadow: 0 4px 6px rgba(0,0,0,0.1); }
        th, td { padding: 12px; border-bottom: 1px solid #eee; text-align: left; }
        th { background: #f1f5f9; color: #64748b; font-size: 12px; }
        .badge { background: #e0f2fe; color: #0369a1; padding: 5px 10px; border-radius: 5px; font-weight: bold; }
        .footer { position: fixed; bottom: 0; left: 0; width: 100%; padding: 15px; background: white; box-sizing: border-box; }
        .btn { width: 100%; padding: 15px; border: none; border-radius: 10px; color: white; font-weight: bold; background: #10b981; cursor: pointer; }
        #scan-win { display:none; position:fixed; inset:0; background:rgba(0,0,0,0.9); z-index: 2000; align-items:center; justify-content:center; flex-direction:column; }
    </style>
</head>
<body>
    <header>LABORATOR SPV - GESTIUNE STOC</header>
    
    <table>
        <thead><tr><th>PRODUS</th><th>STOC</th></tr></thead>
        <tbody>
            ${produse.length === 0 ? '<tr><td colspan="2">Niciun produs scanat.</td></tr>' : 
            produse.map(p => `
                <tr>
                    <td><b>${p.denumire}</b><br><small style="color:gray">${p.cod}</small></td>
                    <td><span class="badge">${p.bucati} buc</span></td>
                </tr>
            `).join('')}
        </tbody>
    </table>

    <div id="scan-win">
        <div id="reader" style="width:300px; background:white; border-radius:10px;"></div>
        <button onclick="stopScan()" style="margin-top:20px; color:white; background:none; border:1px solid white; padding:10px 20px; border-radius:5px;">ÎNCHIDE CAMERA</button>
    </div>

    <div class="footer">
        <button class="btn" onclick="startScan()">SCANEAZĂ PRODUS (INTRARE)</button>
    </div>

    <script>
        let scanner = null;
        function startScan() {
            document.getElementById('scan-win').style.display='flex';
            scanner = new Html5Qrcode("reader");
            scanner.start({ facingMode: "environment" }, { fps: 10, qrbox: 250 }, (t) => {
                stopScan();
                let nume = prompt("Produs nou scanat! Introdu denumirea produsului:");
                if(nume) {
                    fetch('/api/add', { 
                        method: 'POST', 
                        body: JSON.stringify({ produs: nume, cod: t, bucati: 1 }) 
                    }).then(() => location.reload());
                }
            });
        }
        function stopScan() { if(scanner) scanner.stop().then(() => document.getElementById('scan-win').style.display='none'); }
    </script>
</body>
</html>
    `);
});

server.listen(PORT);