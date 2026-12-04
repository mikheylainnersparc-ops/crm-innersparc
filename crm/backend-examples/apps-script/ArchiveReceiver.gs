/**
 * Inner SPARC archive receiver (Google Apps Script).
 * Receives old CRM rows from the crm-api Edge Function and appends them to this spreadsheet.
 *
 * Setup (once):
 *  1. Create a Google Spreadsheet named e.g. "Inner SPARC Backup (Archive)".
 *  2. Extensions > Apps Script. Paste this file. 
 *  3. Project Settings > Script properties > add  ARCHIVE_SECRET = a long random string.
 *  4. Deploy > New deployment > type "Web app" > Execute as: Me > Who has access: Anyone > Deploy.
 *  5. Copy the Web app URL. In Supabase, set the function secrets:
 *       ARCHIVE_WEBHOOK_URL    = that URL
 *       ARCHIVE_WEBHOOK_SECRET = the same ARCHIVE_SECRET
 *       ARCHIVE_SHEET_URL      = the spreadsheet's normal link (used by the "Open Backup Spreadsheet" button)
 *
 * Every row is keyed by its "_sheet_row" value, so sending a batch twice never creates duplicates.
 * The function answers with how many of the sent rows are present in the sheet; the CRM deletes
 * rows from Supabase only when that number equals the number it sent.
 */
function doPost(e) {
  try {
    var secret = PropertiesService.getScriptProperties().getProperty('ARCHIVE_SECRET');
    var req = JSON.parse(e.postData.contents);
    if (!secret || req.secret !== secret) return out_({ ok: false, error: 'Unauthorized' });
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    if (req.action === 'ping') return out_({ ok: true, name: ss.getName(), url: ss.getUrl() });

    var name = String(req.table || '').replace(/[\[\]\*\?\/\\:]/g, '_').slice(0, 90);
    if (!name || !req.rows || !req.rows.length) return out_({ ok: false, error: 'Nothing to store' });
    var sh = ss.getSheetByName(name) || ss.insertSheet(name);

    // header row: keep the existing one, add any new columns at the end
    var header = sh.getLastRow() > 0 ? sh.getRange(1, 1, 1, Math.max(1, sh.getLastColumn())).getValues()[0].map(String) : [];
    var added = false;
    (req.columns || []).forEach(function (c) { if (header.indexOf(c) < 0) { header.push(c); added = true; } });
    if (added || sh.getLastRow() === 0) {
      sh.getRange(1, 1, 1, header.length).setValues([header]).setFontWeight('bold');
      sh.setFrozenRows(1);
    }

    // existing keys, so a resent batch is not appended twice
    var keyCol = header.indexOf('_sheet_row') + 1, have = {};
    if (keyCol > 0 && sh.getLastRow() > 1) {
      sh.getRange(2, keyCol, sh.getLastRow() - 1, 1).getValues().forEach(function (r) { have[String(r[0])] = true; });
    }
    var fresh = req.rows.filter(function (r) { return keyCol < 1 || !have[String(r._sheet_row)]; });
    if (fresh.length) {
      var values = fresh.map(function (r) {
        return header.map(function (h) { var v = r[h]; v = v === null || v === undefined ? '' : String(v); return v.length > 49000 ? v.slice(0, 49000) : v; });
      });
      var start = sh.getLastRow() + 1;
      var rng = sh.getRange(start, 1, values.length, header.length);
      rng.setNumberFormat('@');            // keep text exactly as stored (no date/number conversion)
      rng.setValues(values);
    }
    SpreadsheetApp.flush();

    // verify: how many of the sent keys are now in the sheet
    var present = req.rows.length;
    if (keyCol > 0) {
      var now = {};
      sh.getRange(2, keyCol, Math.max(1, sh.getLastRow() - 1), 1).getValues().forEach(function (r) { now[String(r[0])] = true; });
      present = req.rows.filter(function (r) { return now[String(r._sheet_row)]; }).length;
    }
    return out_({ ok: true, received: req.rows.length, appended: fresh.length, present: present, sheetRows: Math.max(0, sh.getLastRow() - 1) });
  } catch (err) {
    return out_({ ok: false, error: String(err) });
  }
}
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
