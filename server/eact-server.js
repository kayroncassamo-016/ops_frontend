/**
 * Backend Node/Express para o processamento do ficheiro EACT.
 *
 * PORQUÊ ISTO EXISTE (e não faz parte do Angular):
 * O Next.js original tinha uma "API route" (app/api/eact/route.ts) que
 * corria no servidor porque o ficheiro EACT pode ser muito grande — era
 * lido com streaming (ExcelJS WorkbookReader) para não estourar a memória
 * do browser. O Angular é uma framework 100% cliente: não tem "API
 * routes" embutidas como o Next.js. Este ficheiro é o equivalente desse
 * endpoint, como um pequeno servidor Express separado — expõe o mesmo
 * contrato (POST /api/eact com multipart/form-data, campo "file") para o
 * frontend Angular chamar via fetch.
 *
 * No mozaops-web, /api/eact já está ligado no proxy.conf.json
 * (ng serve → localhost:3002), na mesma topologia dos outros backends do
 * projecto (validação de fecho na 8001, casos na 8002).
 *
 * Para correr: npm run server:eact — precisa de "express", "multer" e
 * "exceljs" instalados (estão em optionalDependencies do package.json).
 */

const express = require('express');
const multer = require('multer');
const ExcelJS = require('exceljs');
const { writeFile, unlink } = require('fs/promises');
const { tmpdir } = require('os');
const path = require('path');

const app = express();
const upload = multer();

// Ajuste o CORS conforme o domínio onde o Angular estiver hospedado.
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

function normalize(v) {
  if (v === null || v === undefined) return '';
  return String(v)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function normVal(v) {
  return String(v ?? '')
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();
}

app.post('/api/eact', upload.single('file'), async (req, res) => {
  let tmpPath = null;
  try {
    const file = req.file;
    if (!file) return res.status(400).json({ error: 'Ficheiro em falta.' });

    tmpPath = path.join(tmpdir(), `eact-${Date.now()}.xlsx`);
    await writeFile(tmpPath, file.buffer);

    const wb = new ExcelJS.stream.xlsx.WorkbookReader(tmpPath, {
      entries: 'emit',
      worksheets: 'emit',
      sharedStrings: 'cache',
    });

    let cSit = -1;
    let cContrato = -1;
    let cEntSolta = -1;
    let cEntAssoc = -1;
    let totalBruto = 0;
    const vistosEnc = new Set();
    let encerradas = 0;
    const vistosSolta = new Set();
    let entidadesSoltas = 0;
    let consecutiveEmpty = 0;

    for await (const worksheetReader of wb) {
      const sheetName = worksheetReader.name ?? '';
      if (!normalize(sheetName).includes('export')) continue;

      for await (const row of worksheetReader) {
        const vals = row.values;
        if (row.number === 1) {
          const header = vals.map(normalize);
          cSit = header.indexOf(normalize('DSC_SIT'));
          cContrato = header.indexOf(normalize('COD_CONTRATO'));
          cEntSolta = header.indexOf(normalize('ENTIDADE_SOLTA'));
          cEntAssoc = header.indexOf(normalize('ENTIDADE_ASSOCIADA'));
          continue;
        }
        if (vals.every((v) => v === undefined || v === null)) {
          consecutiveEmpty++;
          // O ficheiro declara 1.048.576 linhas mas só tem dados reais nas
          // primeiras centenas de milhares — corta ao fim de 2000 linhas
          // vazias seguidas em vez de percorrer o resto à toa.
          if (consecutiveEmpty > 2000) break;
          continue;
        }
        consecutiveEmpty = 0;
        totalBruto++;
        if (normVal(vals[cSit]) === 'ENCERRADA') {
          const k = vals[cContrato];
          if (!vistosEnc.has(k)) {
            vistosEnc.add(k);
            encerradas++;
          }
        }
        if (normVal(vals[cEntSolta]) === 'SIM') {
          const k = vals[cEntAssoc];
          if (!vistosSolta.has(k)) {
            vistosSolta.add(k);
            entidadesSoltas++;
          }
        }
      }
    }

    res.json({ totalBruto, encerradas, entidadesSoltas });
  } catch (e) {
    console.error('Erro /api/eact:', e);
    res.status(500).json({ error: e instanceof Error ? `${e.name}: ${e.message}` : String(e) });
  } finally {
    if (tmpPath) await unlink(tmpPath).catch(() => {});
  }
});

const PORT = process.env.PORT || 3002;
app.listen(PORT, () => console.log(`Servidor EACT a correr em http://localhost:${PORT}`));
