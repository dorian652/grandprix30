/**
 * Grand Prix de nos 30 ans : enregistrement des engagements par écurie.
 *
 * Installation (une seule fois, environ 5 minutes) :
 *  1. Créer une feuille Google Sheets vide, nommée par exemple « GP 30 ans - Engagements ».
 *  2. Menu Extensions > Apps Script. Supprimer le contenu, coller ce fichier, enregistrer (icône disquette).
 *  3. Bouton bleu « Déployer » > « Nouveau déploiement » > type « Application Web ».
 *     - Exécuter en tant que : Moi
 *     - Qui a accès : Tout le monde
 *     > Déployer. Autoriser l'accès quand Google le demande (compte > Paramètres avancés > Accéder au projet).
 *  4. Copier l'URL « Application Web » (elle se termine par /exec) et l'envoyer à Dorian :
 *     elle est collée dans index.html (constante API_URL).
 *
 * Mode organisateur : sur le site, ajouter #admin à l'adresse, saisir le code ADMIN_PIN ci-dessous,
 * et une croix apparaît sur chaque inscription et chaque chrono pour les retirer.
 *
 * La feuille se remplit toute seule :
 *  - onglet « Engagements » : une ligne par engagement (horodatage, identifiant, écurie, pilote 1, pilote 2, message) ;
 *  - onglet « PitStop » : une ligne par participant au concours (horodatage, identifiant, prénom, nom, temps en ms) ;
 *  - onglet « Photos » : une ligne par photo déposée dans la galerie (les fichiers vont dans le dossier Drive « GP 30 ans - Photos »).
 * On peut supprimer une ligne à la main pour retirer quelqu'un.
 *
 * Après toute modification de ce fichier : Déployer > Gérer les déploiements > crayon > Version : Nouvelle version > Déployer.
 * La première fois que la galerie est utilisée, Google demande une autorisation supplémentaire (accès à Drive).
 */

var ADMIN_PIN = 'A-REMPLACER';   // code organisateur : à définir avant de déployer (chiffres ou lettres, entre apostrophes)
var SHEET_NAME = 'Engagements';
var PIT_SHEET = 'PitStop';
var MAX_SEATS = 30;
var HEADERS = ['Horodatage', 'Identifiant', 'Écurie', 'Pilote 1', 'Pilote 2', 'Message'];
var PIT_HEADERS = ['Horodatage', 'Identifiant', 'Prénom', 'Nom', 'Temps (ms)'];
var PHOTO_SHEET = 'Photos';
var PHOTO_FOLDER = 'GP 30 ans - Photos';
var PHOTO_HEADERS = ['Horodatage', 'Fichier', 'Photographe', 'Écurie', 'Déposant', 'Légende'];
// Garde-fous contre les abus : au-delà, le script refuse poliment jusqu'à la fin de la période.
var MAX_PIN_FAILS = 5;        // codes organisateur faux tolérés, puis blocage de 15 minutes (même le bon code)
var MAX_PHOTOS_10MIN = 20;    // photos acceptées en 10 minutes, tous invités confondus
var MAX_WRITES_10MIN = 60;    // engagements et chronos acceptés en 10 minutes, tous invités confondus

function doGet(e) {
  if (e && e.parameter && e.parameter.what === 'photos') return json_(photoList_());
  return json_(list_());
}

function doPost(e) {
  try {
    var body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var id = clean_(body.id, 64);
    if (!id) return json_({ ok: false, error: 'invalid' });

    if (body.action === 'admin_check') {
      var okPin = pinOk_(body.pin);
      return json_({ ok: okPin, error: okPin ? undefined : 'pin' });
    }
    if (body.action === 'admin_delete_photo') {
      if (!pinOk_(body.pin)) return json_({ ok: false, error: 'pin' });
      var fid = clean_(body.target, 80);
      var psh = photoSheet_();
      var prows = psh.getDataRange().getValues();
      for (var q = prows.length - 1; q >= 1; q--) {
        if (String(prows[q][1]) === fid) psh.deleteRow(q + 1);
      }
      try { DriveApp.getFileById(fid).setTrashed(true); } catch (err) {}
      return json_(photoList_());
    }
    if (body.action === 'photo_upload') {
      var data = String(body.data || '');
      if (data.indexOf('base64,') >= 0) data = data.split('base64,')[1];
      if (!data || data.length > 12000000) return json_({ ok: false, error: 'invalid' });
      if (!quota_('photos', MAX_PHOTOS_10MIN, 600)) return json_({ ok: false, error: 'busy' });
      var who = clean_(body.name, 60) || 'Pilote anonyme';
      var team = clean_(body.team, 40);
      var caption = clean_(body.caption, 140);
      var bytes = Utilities.base64Decode(data);
      var stamp = Utilities.formatDate(new Date(), 'Europe/Brussels', 'yyyyMMdd-HHmmss');
      var blob = Utilities.newBlob(bytes, 'image/jpeg', 'gp30-' + stamp + '-' + who.replace(/[^A-Za-z0-9]+/g, '_') + '.jpg');
      var file = photoFolder_().createFile(blob);
      try { file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (err) {}
      photoSheet_().appendRow([new Date(), file.getId(), who, team, id, caption]);
      return json_(photoList_());
    }
    if (body.action === 'admin_delete' || body.action === 'admin_delete_pit') {
      if (!pinOk_(body.pin)) return json_({ ok: false, error: 'pin' });
      var target = clean_(body.target, 64);
      var tsh = body.action === 'admin_delete' ? sheet_() : pitSheet_();
      var trows = tsh.getDataRange().getValues();
      for (var t = trows.length - 1; t >= 1; t--) {
        if (String(trows[t][1]) === target) tsh.deleteRow(t + 1);
      }
      return json_(list_());
    }

    if (body.action !== 'delete' && !quota_('ecritures', MAX_WRITES_10MIN, 600)) return json_({ ok: false, error: 'busy' });
    var lock = LockService.getScriptLock();
    lock.waitLock(8000);
    try {
      if (body.action === 'pitstop') {
        var first = clean_(body.first, 40), last = clean_(body.last, 40), ms = Math.round(Number(body.ms));
        if (!first || !last || !(ms > 0) || ms > 600000) return json_({ ok: false, error: 'invalid' });
        var ps = pitSheet_();
        var prow = ps.getDataRange().getValues();
        var pIndex = -1;
        for (var k = 1; k < prow.length; k++) { if (String(prow[k][1]) === id) { pIndex = k + 1; break; } }
        if (pIndex > 0 && Number(prow[pIndex - 1][4]) <= ms) return json_(list_());
        var prowData = [new Date(), id, first, last, ms];
        if (pIndex > 0) ps.getRange(pIndex, 1, 1, prowData.length).setValues([prowData]);
        else ps.appendRow(prowData);
        return json_(list_());
      }
      var sh = sheet_();
      var rows = sh.getDataRange().getValues();
      var rowIndex = -1;
      for (var i = 1; i < rows.length; i++) {
        if (String(rows[i][1]) === id) { rowIndex = i + 1; break; }
      }

      if (body.action === 'delete') {
        if (rowIndex > 0) sh.deleteRow(rowIndex);
        return json_(list_());
      }

      var team = clean_(body.team, 40);
      var pilot1 = clean_(body.pilot1, 40);
      var pilot2 = clean_(body.pilot2, 40);
      var note = clean_(body.note, 200);
      if (!team || !pilot1) return json_({ ok: false, error: 'invalid' });

      var taken = 0;
      for (var j = 1; j < rows.length; j++) {
        if (String(rows[j][2]) === team && String(rows[j][1]) !== id) {
          taken += rows[j][4] ? 2 : 1;
        }
      }
      var need = pilot2 ? 2 : 1;
      if (taken + need > MAX_SEATS) return json_({ ok: false, error: 'full' });

      var row = [new Date(), id, team, pilot1, pilot2, note];
      if (rowIndex > 0) sh.getRange(rowIndex, 1, 1, row.length).setValues([row]);
      else sh.appendRow(row);
    } finally {
      lock.releaseLock();
    }
    return json_(list_());
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  }
}

function sheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) {
    sh = ss.insertSheet(SHEET_NAME);
  }
  if (sh.getLastRow() === 0) {
    sh.appendRow(HEADERS);
    sh.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

function pitSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(PIT_SHEET);
  if (!sh) sh = ss.insertSheet(PIT_SHEET);
  if (sh.getLastRow() === 0) {
    sh.appendRow(PIT_HEADERS);
    sh.getRange(1, 1, 1, PIT_HEADERS.length).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

function photoFolder_() {
  var it = DriveApp.getFoldersByName(PHOTO_FOLDER);
  return it.hasNext() ? it.next() : DriveApp.createFolder(PHOTO_FOLDER);
}

function photoSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(PHOTO_SHEET);
  if (!sh) sh = ss.insertSheet(PHOTO_SHEET);
  if (sh.getLastRow() === 0) {
    sh.appendRow(PHOTO_HEADERS);
    sh.getRange(1, 1, 1, PHOTO_HEADERS.length).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

function photoList_() {
  var rows = photoSheet_().getDataRange().getValues();
  var out = [];
  for (var i = rows.length - 1; i >= 1; i--) {
    var r = rows[i];
    if (!r[1]) continue;
    out.push({ id: String(r[1]), name: String(r[2]), team: String(r[3]), caption: String(r[5] || ''), at: r[0] instanceof Date ? r[0].toISOString() : String(r[0]) });
    if (out.length >= 600) break;
  }
  return { ok: true, photos: out };
}

function pitList_() {
  var rows = pitSheet_().getDataRange().getValues();
  var out = [];
  for (var i = 1; i < rows.length; i++) {
    var r = rows[i];
    if (!r[1] || !(Number(r[4]) > 0)) continue;
    out.push({ id: String(r[1]), first: String(r[2]), last: String(r[3]), ms: Number(r[4]) });
  }
  out.sort(function (a, b) { return a.ms - b.ms; });
  return out.slice(0, 50);
}

function list_() {
  var sh = sheet_();
  var rows = sh.getDataRange().getValues();
  var out = [];
  for (var i = 1; i < rows.length; i++) {
    var r = rows[i];
    if (!r[1]) continue;
    out.push({
      id: String(r[1]),
      team: String(r[2]),
      pilot1: String(r[3]),
      pilot2: String(r[4] || ''),
      note: String(r[5] || ''),
      at: r[0] instanceof Date ? r[0].toISOString() : String(r[0])
    });
  }
  return { ok: true, entries: out, pitstop: pitList_() };
}

function clean_(v, max) {
  return String(v === undefined || v === null ? '' : v).replace(/[\r\n\t]+/g, ' ').trim().slice(0, max);
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/* Code organisateur, avec blocage après MAX_PIN_FAILS essais faux (compteur gardé 15 minutes). */
function pinOk_(pin) {
  var cache = CacheService.getScriptCache();
  var fails = Number(cache.get('pin_fails') || 0);
  if (fails >= MAX_PIN_FAILS) return false;
  if (String(pin) === ADMIN_PIN) return true;
  cache.put('pin_fails', String(fails + 1), 900);
  return false;
}

/* Compteur simple : au plus max opérations par période (en secondes). */
function quota_(key, max, seconds) {
  var cache = CacheService.getScriptCache();
  var n = Number(cache.get(key) || 0);
  if (n >= max) return false;
  cache.put(key, String(n + 1), seconds);
  return true;
}
