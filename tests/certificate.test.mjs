import test from 'node:test';
import assert from 'node:assert/strict';
import { G, resetState } from '../src/core/state.js';
import { QUESTIONS } from '../src/data/quizBank.js';
import { CHAPTERS } from '../src/data/chapters.js';
import {
  buildCertificateData,
  verifyCertificateData,
  computeCheckCode,
} from '../src/core/certificate.js';

test('certificate builds deterministic P4A verification code and catches tampering', () => {
  resetState();
  G.progress[1].done = true;
  G.progress[2].done = true;
  G.chapterStats[1] = { attempts: 6, firstTry: 6, damageTaken: 0, bestRank: 'S' };
  G.chapterStats[2] = { attempts: 6, firstTry: 5, damageTaken: 1, bestRank: 'A' };
  G.qAnswered.add('v1');
  G.qAnswered.add('f1');

  const cert = buildCertificateData(G, {
    studentName: 'Li Ming',
    studentId: '2026280001',
    chapters: CHAPTERS,
    questions: QUESTIONS,
    issuedDate: '2026-12-16',
    lang: 'en',
  });

  assert.match(cert.checkCode, /^P4A-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
  assert.equal(verifyCertificateData(cert), true);
  assert.equal(cert.doneCount, 2);
  assert.equal(cert.ranks[0], 'S');
  assert.equal(cert.ranks[1], 'A');
  assert.match(cert.checkInLine, /2026280001/);
  assert.match(cert.checkInLine, new RegExp(cert.checkCode));

  // Tampering with cleared count or student ID must invalidate verification!
  assert.equal(verifyCertificateData({ ...cert, doneCount: 11 }), false);
  assert.equal(verifyCertificateData({ ...cert, studentId: '2026999999' }), false);
  assert.equal(verifyCertificateData({ ...cert, ranks: ['S', 'S', ...cert.ranks.slice(2)] }), false);
  assert.equal(computeCheckCode(cert), cert.checkCode);
  // Standard checkCode is identical with explicit hardcore:false vs omitted
  const { hardcore: _omitted, ...certNoFlag } = cert;
  assert.equal(computeCheckCode(certNoFlag), cert.checkCode);

  // Hardcore certificate produces a distinct tamper-evident checksum and badge text
  G.hardcore = true;
  const hcCert = buildCertificateData(G, {
    studentName: 'Li Ming',
    studentId: '2026280001',
    chapters: CHAPTERS,
    questions: QUESTIONS,
    issuedDate: '2026-12-16',
    lang: 'en',
  });
  assert.equal(hcCert.hardcore, true);
  assert.notEqual(hcCert.checkCode, cert.checkCode);
  assert.equal(verifyCertificateData(hcCert), true);
  assert.equal(verifyCertificateData({ ...hcCert, hardcore: false }), false);
  assert.match(hcCert.checkInLine, /HARDCORE/);
  resetState();
});
