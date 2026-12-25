/**
 * Reisekasse -> Google Tabelle + Belegfotos in Google Drive
 * 1. script.google.com > Neues Projekt, diesen Code einfügen, speichern.
 * 2. Oben Funktion "einrichten" wählen, Ausführen, Zugriff erlauben.
 *    Das legt die Tabelle "Reisekasse" und den Ordner "Reisekasse Belege" an.
 * 3. Bereitstellen > Neue Bereitstellung > Web-App
 *    (Ausführen als: Ich, Zugriff: Jeder). Die Web-App-URL in der App eintragen.
 */
const SPALTEN = ['Datum', 'Uhrzeit', 'Betrag', 'Währung', 'Kurs', 'Euro', 'Kategorie', 'Notiz',
  'Zoll', 'Belege', 'Karte', 'Breite', 'Länge', 'Genauigkeit m', 'Status', 'id'];
const ID = SPALTEN.length;

function einrichten() {
  Logger.log('Tabelle: ' + tabelle().getUrl());
  Logger.log('Belege: ' + ordner().getUrl());
}

function tabelle() {
  const p = PropertiesService.getScriptProperties();
  const id = p.getProperty('tabelle');
  if (id) return SpreadsheetApp.openById(id);
  const ss = SpreadsheetApp.getActiveSpreadsheet() || SpreadsheetApp.create('Reisekasse');
  p.setProperty('tabelle', ss.getId());
  return ss;
}

function ordner() {
  const p = PropertiesService.getScriptProperties();
  const id = p.getProperty('ordner');
  if (id) return DriveApp.getFolderById(id);
  const f = DriveApp.createFolder('Reisekasse Belege');
  p.setProperty('ordner', f.getId());
  return f;
}

function blatt() {
  const ss = tabelle();
  let sh = ss.getSheetByName('Ausgaben');
  if (!sh) {
    sh = ss.insertSheet('Ausgaben', 0);
    sh.getRange(1, 1, 1, ID).setValues([SPALTEN]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    const d = JSON.parse(e.postData.contents);
    if (d.kind === 'test') return json({ ok: true, url: tabelle().getUrl() });
    if (d.kind === 'foto') return json({ ok: true, url: foto(d) });
    if (d.kind === 'zeilen') return json({ ok: true, ids: zeilen(d.zeilen) });
    return json({ ok: false, error: 'Unbekannte Anfrage' });
  } catch (err) {
    return json({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

// Gleicher Dateiname = schon hochgeladen, dann nur den Link zurückgeben
function foto(d) {
  const f = ordner();
  const da = f.getFilesByName(d.name);
  if (da.hasNext()) return da.next().getUrl();
  return f.createFile(Utilities.newBlob(Utilities.base64Decode(d.daten), 'image/jpeg', d.name)).getUrl();
}

// Vorhandene id wird überschrieben, neue id angehängt
function zeilen(liste) {
  const sh = blatt();
  const n = sh.getLastRow() - 1;
  const pos = {};
  if (n > 0) sh.getRange(2, ID, n, 1).getValues().forEach((z, i) => { pos[z[0]] = i + 2; });
  let ende = sh.getLastRow();
  return liste.map(d => {
    const zeile = SPALTEN.map(k => sicher(d[k]));
    const r = pos[d.id] || (pos[d.id] = ++ende);
    if (r > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), 50);
    sh.getRange(r, 1, 1, ID).setValues([zeile]);
    return d.id;
  });
}

// Text, der wie eine Formel aussieht, als Text speichern
function sicher(v) {
  if (v === undefined || v === null) return '';
  return typeof v === 'string' && /^[=+\-@]/.test(v) ? "'" + v : v;
}

function json(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
