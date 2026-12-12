/**
 * Fahrtenbuch -> Google Tabelle
 * In der Tabelle: Erweiterungen > Apps Script, diesen Code einfügen, speichern,
 * dann Bereitstellen > Neue Bereitstellung > Web-App
 * (Ausführen als: Ich, Zugriff: Jeder). Die Web-App-URL in der Fahrtenbuch-App eintragen.
 */
const SPALTEN = ['Nr','Erfasst','Typ','Art','Start','Ende','Fahrzeug','kmStart','kmEnde','km',
  'Startort','Zielort','Zweck','Mitfahrer','Liter','Betrag','Notiz','BezugNr','Grund','Hash','id'];

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const d = JSON.parse(e.postData.contents);
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sh = ss.getSheetByName('Protokoll') || ss.insertSheet('Protokoll');
    if (sh.getLastRow() === 0) {
      sh.appendRow(SPALTEN);
      sh.setFrozenRows(1);
      sh.getRange(1, 1, 1, SPALTEN.length).setFontWeight('bold');
    }
    // Doppelte Einträge (gleiche Nr und Hash) überspringen
    const n = sh.getLastRow() - 1;
    if (n > 0 && d.Typ !== 'Test') {
      const vorhanden = sh.getRange(2, 1, n, 20).getValues();
      if (vorhanden.some(z => z[0] === d.Nr && z[19] === d.Hash)) return text('dup');
    }
    sh.appendRow(SPALTEN.map(k => d[k] === undefined ? '' : d[k]));
    return text('ok');
  } catch (err) {
    return text('error ' + err);
  } finally {
    lock.releaseLock();
  }
}

function text(t) {
  return ContentService.createTextOutput(t).setMimeType(ContentService.MimeType.TEXT);
}
