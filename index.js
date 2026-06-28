const express = require('express');
const fs = require('fs');
const path = require('path');
const { Telegraf } = require('telegraf');

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, 'data.json');

app.use(express.json());

let botTokens = [];
let activeBots = {};
let typingIntervals = {};
let spamIntervals = {};

function veriYukle() {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const veri = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
      botTokens = veri.tokens || [];
      console.log('✅ ' + botTokens.length + ' bot yüklendi');
    } else {
      fs.writeFileSync(DATA_FILE, JSON.stringify({ tokens: [] }, null, 2));
      console.log('📁 data.json oluşturuldu');
    }
  } catch (hata) {
    console.error('❌ Veri yükleme hatası:', hata.message);
    botTokens = [];
  }
}

function veriKaydet() {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify({ tokens: botTokens }, null, 2), 'utf8');
    console.log('💾 Veri kaydedildi (' + botTokens.length + ' bot)');
    return true;
  } catch (hata) {
    console.error('❌ Veri kaydetme hatası:', hata.message);
    return false;
  }
}

veriYukle();

function botBaslat(token, chatId, hiz) {
  try {
    if (activeBots[token]) {
      try { activeBots[token].stop(); } catch(e) {}
      delete activeBots[token];
    }
    if (typingIntervals[token]) {
      clearInterval(typingIntervals[token]);
      delete typingIntervals[token];
    }
    if (spamIntervals[token]) {
      clearInterval(spamIntervals[token]);
      delete spamIntervals[token];
    }
    
    const bot = new Telegraf(token);
    activeBots[token] = bot;
    
    bot.launch().then(function() {
      console.log('✅ Bot ' + token.substring(0,10) + '... başlatıldı, chat: ' + chatId);
    }).catch(function(hata) {
      console.error('❌ Bot başlatma hatası:', hata.message);
    });
    
    typingIntervals[token] = setInterval(function() {
      try {
        if (activeBots[token]) {
          activeBots[token].telegram.sendChatAction(chatId, 'typing').catch(function() {});
        }
      } catch(e) {}
    }, 2000);
    
    return bot;
  } catch(e) {
    console.error('Bot başlatma hatası:', e.message);
  }
}

app.get('/', function(req, res) {
  res.send(`
<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Bot Token Havuzu</title>
<style>
* { margin:0; padding:0; box-sizing:border-box; }
body { background:#0a0a0f; color:#00ff41; font-family:'Courier New',monospace; padding:20px; }
.container { max-width:1200px; margin:0 auto; }
h1 { color:#00ff41; text-shadow:0 0 20px #00ff41; text-align:center; margin-bottom:30px; font-size:28px; border-bottom:2px solid #00ff41; padding-bottom:15px; }
.card { background:#111118; border:1px solid #00ff41; border-radius:10px; padding:20px; margin-bottom:20px; }
.card h3 { color:#00ff41; margin-bottom:15px; font-size:18px; }
input, select, textarea { background:#0a0a0f; border:1px solid #00ff41; color:#00ff41; padding:10px 15px; border-radius:5px; width:100%; margin-bottom:10px; font-family:'Courier New',monospace; }
input:focus, select:focus, textarea:focus { outline:none; box-shadow:0 0 15px #00ff41; }
button { background:#00ff41; color:#0a0a0f; border:none; padding:10px 20px; border-radius:5px; cursor:pointer; font-weight:bold; font-family:'Courier New',monospace; transition:0.3s; margin:5px; }
button:hover { box-shadow:0 0 25px #00ff41; transform:scale(1.02); }
button.danger { background:#ff0040; color:#fff; }
button.danger:hover { box-shadow:0 0 25px #ff0040; }
.grid-2 { display:grid; grid-template-columns:1fr 1fr; gap:20px; }
table { width:100%; border-collapse:collapse; margin-top:15px; }
th { text-align:left; border-bottom:2px solid #00ff41; padding:10px 5px; }
td { padding:8px 5px; border-bottom:1px solid #333; word-break:break-all; }
.status { color:#00ff41; }
#log { height:200px; overflow-y:auto; background:#0a0a0f; border:1px solid #333; padding:10px; border-radius:5px; font-size:12px; }
#log div { padding:3px 0; border-bottom:1px solid #111; }
.mesaj-list { max-height:300px; overflow-y:auto; }
.mesaj-item { padding:5px; border-bottom:1px solid #222; font-size:13px; }
</style>
</head>
<body>
<div class="container">
<h1>⚡ BOT TOKEN HAVUZU ⚡</h1>

<div class="grid-2">
<div>
<div class="card">
<h3>➕ YENI BOT EKLE</h3>
<input type="text" id="tokenInput" placeholder="Bot Token">
<input type="text" id="chatIdInput" placeholder="Chat ID">
<input type="number" id="hizInput" placeholder="Hiz (ms)" value="1000">
<button onclick="botEkle()">BOT EKLE</button>
</div>

<div class="card">
<h3>📨 MESAJ GONDER</h3>
<select id="tokenSec"></select>
<textarea id="mesajInput" placeholder="Mesaj" rows="3"></textarea>
<input type="number" id="mesajHiz" placeholder="Hiz (ms)" value="1000">
<button onclick="mesajGonder()">TEK MESAJ</button>
<button onclick="spamBaslat()" class="danger">♾️ SPAM BASLAT</button>
<button onclick="spamDurdur()" class="danger">⏹ SPAM DURDUR</button>
</div>
</div>

<div>
<div class="card">
<h3>📊 BOT LISTESI</h3>
<div id="botList"></div>
</div>
</div>
</div>

<div class="card">
<h3>📜 MESAJ LOG</h3>
<div id="log"></div>
</div>

<div class="card">
<h3>💬 TÜM MESAJLAR</h3>
<div id="tumMesajlar" class="mesaj-list"></div>
</div>

<div class="card" style="text-align:center;">
<button onclick="refresh()">🔄 YENILE</button>
</div>
</div>

<script>
var tokenler = [];

async function refresh() {
  try {
    var res = await fetch('/api/tokenler');
    tokenler = await res.json();
    renderBotList();
    renderTokenSelect();
    renderTumMesajlar();
  } catch(e) {}
}

function renderBotList() {
  var div = document.getElementById('botList');
  if (!tokenler.length) {
    div.innerHTML = '<p style="color:#888;">Henuz bot eklenmedi</p>';
    return;
  }
  var html = '<table><tr><th>Token</th><th>Chat ID</th><th>Hiz</th><th>Mesaj</th><th>Durum</th></tr>';
  tokenler.forEach(function(t) {
    var mesajSayisi = t.mesajlar ? t.mesajlar.length : 0;
    html += '<tr><td>' + t.token.substring(0,15) + '...</td><td>' + t.chatId + '</td><td>' + (t.hiz || 1000) + 'ms</td><td>' + mesajSayisi + '</td><td class="status">● Aktif</td></tr>';
  });
  html += '</table>';
  div.innerHTML = html;
}

function renderTokenSelect() {
  var sel = document.getElementById('tokenSec');
  sel.innerHTML = '';
  tokenler.forEach(function(t) {
    var opt = document.createElement('option');
    opt.value = t.token;
    opt.textContent = t.token.substring(0,20) + '... (' + t.chatId + ')';
    sel.appendChild(opt);
  });
}

function renderTumMesajlar() {
  var div = document.getElementById('tumMesajlar');
  var html = '';
  var toplam = 0;
  tokenler.forEach(function(t) {
    if (t.mesajlar && t.mesajlar.length) {
      t.mesajlar.forEach(function(m) {
        toplam++;
        var zaman = new Date(m.zaman).toLocaleString();
        html += '<div class="mesaj-item">[ ' + zaman + ' ] ' + t.token.substring(0,10) + '... → ' + m.mesaj + '</div>';
      });
    }
  });
  if (!html) html = '<p style="color:#888;">Henuz mesaj yok</p>';
  else html = '<p style="color:#888;margin-bottom:10px;">Toplam ' + toplam + ' mesaj</p>' + html;
  div.innerHTML = html;
}

async function botEkle() {
  var token = document.getElementById('tokenInput').value.trim();
  var chatId = document.getElementById('chatIdInput').value.trim();
  var hiz = parseInt(document.getElementById('hizInput').value) || 1000;
  if (!token || !chatId) { alert('Token ve Chat ID gerekli'); return; }
  await fetch('/api/tokenler', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token: token, chatId: chatId, hiz: hiz })
  });
  document.getElementById('tokenInput').value = '';
  document.getElementById('chatIdInput').value = '';
  refresh();
  logEkle('✅ Bot eklendi: ' + token.substring(0,10) + '...');
}

async function mesajGonder() {
  var token = document.getElementById('tokenSec').value;
  var mesaj = document.getElementById('mesajInput').value.trim();
  var hiz = parseInt(document.getElementById('mesajHiz').value) || 1000;
  if (!token || !mesaj) { alert('Token ve mesaj gerekli'); return; }
  var chatId = tokenler.find(function(t) { return t.token === token; })?.chatId;
  await fetch('/api/mesaj', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token: token, mesaj: mesaj, chatId: chatId, hiz: hiz })
  });
  document.getElementById('mesajInput').value = '';
  logEkle('📨 Mesaj gonderildi: ' + mesaj.substring(0,30));
  refresh();
}

async function spamBaslat() {
  var token = document.getElementById('tokenSec').value;
  var mesaj = document.getElementById('mesajInput').value.trim();
  var hiz = parseInt(document.getElementById('mesajHiz').value) || 1000;
  if (!token || !mesaj) { alert('Token ve mesaj gerekli'); return; }
  var chatId = tokenler.find(function(t) { return t.token === token; })?.chatId;
  await fetch('/api/spam', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token: token, mesaj: mesaj, chatId: chatId, hiz: hiz })
  });
  logEkle('🔥 SPAM BASLATILDI: ' + mesaj.substring(0,30));
}

async function spamDurdur() {
  var token = document.getElementById('tokenSec').value;
  await fetch('/api/spam/' + token, { method: 'DELETE' });
  logEkle('⏹ SPAM DURDURULDU');
}

function logEkle(msg) {
  var div = document.getElementById('log');
  var entry = document.createElement('div');
  entry.textContent = new Date().toLocaleTimeString() + ' - ' + msg;
  div.prepend(entry);
  if (div.children.length > 50) div.removeChild(div.lastChild);
}

refresh();
setInterval(refresh, 5000);
</script>
</body>
</html>
  `);
});

app.get('/api/tokenler', function(req, res) {
  res.json(botTokens);
});

app.post('/api/tokenler', function(req, res) {
  var token = req.body.token;
  var chatId = req.body.chatId;
  var hiz = req.body.hiz || 1000;
  
  if (!token || !chatId) {
    return res.status(400).json({ hata: 'Token ve chatId zorunlu' });
  }
  
  var mevcut = botTokens.find(function(t) { return t.token === token; });
  if (mevcut) {
    mevcut.chatId = chatId;
    mevcut.hiz = hiz;
  } else {
    botTokens.push({ 
      token: token, 
      chatId: chatId, 
      hiz: hiz, 
      mesajlar: [],
      eklenmeZamani: Date.now()
    });
  }
  veriKaydet();
  botBaslat(token, chatId, hiz);
  res.json({ basarili: true });
});

app.post('/api/mesaj', function(req, res) {
  var token = req.body.token;
  var mesaj = req.body.mesaj;
  var chatId = req.body.chatId;
  var hiz = req.body.hiz || 1000;
  
  var botEntry = botTokens.find(function(t) { return t.token === token; });
  if (!botEntry) return res.status(404).json({ hata: 'Token bulunamadı' });
  
  botEntry.mesajlar = botEntry.mesajlar || [];
  botEntry.mesajlar.push({ 
    mesaj: mesaj, 
    zaman: Date.now(),
    chatId: chatId || botEntry.chatId
  });
  veriKaydet();
  
  var bot = activeBots[token];
  if (bot) {
    var gecikme = hiz || botEntry.hiz || 1000;
    setTimeout(function() {
      try {
        bot.telegram.sendMessage(chatId || botEntry.chatId, mesaj).catch(function() {});
      } catch(e) {}
    }, gecikme);
  }
  res.json({ basarili: true });
});

app.post('/api/spam', function(req, res) {
  var token = req.body.token;
  var mesaj = req.body.mesaj;
  var chatId = req.body.chatId;
  var hiz = req.body.hiz || 1000;
  
  var botEntry = botTokens.find(function(t) { return t.token === token; });
  if (!botEntry) return res.status(404).json({ hata: 'Token bulunamadı' });
  
  if (spamIntervals[token]) {
    clearInterval(spamIntervals[token]);
    delete spamIntervals[token];
  }
  
  var bot = activeBots[token];
  if (!bot) return res.status(400).json({ hata: 'Bot aktif degil' });
  
  var gecikme = hiz || botEntry.hiz || 1000;
  var hedefChat = chatId || botEntry.chatId;
  
  botEntry.mesajlar = botEntry.mesajlar || [];
  
  spamIntervals[token] = setInterval(function() {
    try {
      bot.telegram.sendMessage(hedefChat, mesaj).catch(function() {});
      botEntry.mesajlar.push({ 
        mesaj: '[SPAM] ' + mesaj, 
        zaman: Date.now(),
        chatId: hedefChat
      });
      veriKaydet();
    } catch(e) {}
  }, gecikme);
  
  res.json({ basarili: true, mesaj: 'Spam baslatildi' });
});

app.delete('/api/spam/:token', function(req, res) {
  var token = req.params.token;
  if (spamIntervals[token]) {
    clearInterval(spamIntervals[token]);
    delete spamIntervals[token];
  }
  res.json({ basarili: true });
});

app.get('/api/ping', function(req, res) {
  var toplamMesaj = 0;
  botTokens.forEach(function(t) {
    if (t.mesajlar) toplamMesaj += t.mesajlar.length;
  });
  res.json({ 
    status: 'alive', 
    time: Date.now(),
    botSayisi: botTokens.length,
    aktifBot: Object.keys(activeBots).length,
    toplamMesaj: toplamMesaj
  });
});

// ============ RENDER UYKU ENGELLEME ============
setInterval(function() {
  try {
    var url = 'http://localhost:' + PORT + '/api/ping';
    fetch(url).then(function(res) {
      return res.json();
    }).then(function(data) {
      console.log('💓 Render uyku engelleme: ' + data.botSayisi + ' bot, ' + data.toplamMesaj + ' mesaj');
    }).catch(function() {});
  } catch(e) {}
}, 30000);

setInterval(function() {
  try {
    console.log('🔄 Render uyku engelleme ping - ' + new Date().toISOString());
  } catch(e) {}
}, 120000);

setInterval(function() {
  try {
    Object.keys(activeBots).forEach(function(token) {
      try {
        if (activeBots[token]) {
          activeBots[token].telegram.getMe().catch(function() {});
        }
      } catch(e) {}
    });
    console.log('🤖 Bot kontrolü yapıldı');
  } catch(e) {}
}, 300000);

app.listen(PORT, '0.0.0.0', function() {
  console.log('🚀 Sunucu ' + PORT + ' portunda calisiyor');
  console.log('♾️ SISTEM ASLA DURMAYACAK');
  console.log('🔒 VERILER KALICI');
  console.log('🛡️ RENDER UYKU ENGELLEME AKTIF');
  
  botTokens.forEach(function(t) {
    botBaslat(t.token, t.chatId, t.hiz || 1000);
  });
});

// ============ HATA YAKALAMA ============
process.on('uncaughtException', function(err) {
  console.log('⚠️ Hata yakalandi:', err.message);
});

process.on('unhandledRejection', function(err) {
  console.log('⚠️ Promise hatasi:', err);
});

process.on('SIGINT', function() {
  console.log('⚠️ SIGINT alindi - SISTEM KAPATILMIYOR!');
});

process.on('SIGTERM', function() {
  console.log('⚠️ SIGTERM alindi - SISTEM KAPATILMIYOR!');
});

console.log('🔥 SISTEM HAZIR - RENDER ASLA UYUMAZ!');