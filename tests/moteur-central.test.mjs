import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import vm from "node:vm";

const source = fs.readFileSync(new URL("../worker.js", import.meta.url), "utf8");

function extractFunction(startMarker, endMarker, name) {
  const start = source.indexOf(startMarker);
  const end = source.indexOf(endMarker, start);
  assert.notEqual(start, -1, `${name} declaration exists`);
  assert.notEqual(end, -1, `${name} end marker exists`);
  return source.slice(start, end).trim();
}

const parseJsonLimited = vm.runInNewContext(
  `${extractFunction("async function parseJsonLimited", "function htmlToText", "parseJsonLimited")}\nparseJsonLimited`,
  { TextDecoder }
);
const asianHelpers = vm.runInNewContext(
  `${extractFunction("function asianSettlementResult", "async function garder", "Asian settlement helpers")}\n({ asianSettlementResult, settleAsianPrediction })`
);
const engineSource = extractFunction("function moteurCentral(d) {", "// Robot de 6h", "moteurCentral");
const moteurCentral = vm.runInNewContext(`${engineSource}\nmoteurCentral`, asianHelpers);
const updatePredictionHistory = vm.runInNewContext(
  `${extractFunction("async function actualiserHistoriquePronostics", "function bilanFiabilite", "actualiserHistoriquePronostics")}\nactualiserHistoriquePronostics`,
  { settleAsianPrediction: asianHelpers.settleAsianPrediction }
);

const team = (overrides = {}) => ({
  goalsFor: 1.5,
  goalsAgainst: 1.2,
  xg: 1.5,
  xga: 1.2,
  matchesPlayed: 20,
  ...overrides,
});

test("ignores invalid negative recent xG values and warns", () => {
  const plain = moteurCentral({ home: team(), away: team() });
  const invalid = moteurCentral({
    home: team({ xgRecent: "-1 1 1", xgaRecent: "-1 1 1" }),
    away: team(),
  });

  assert.equal(invalid.expectedGoals.home, plain.expectedGoals.home);
  assert.equal(invalid.expectedGoals.away, plain.expectedGoals.away);
  assert.equal(invalid.warnings.length, 2);
  assert.match(invalid.warnings[0], /xG récents domicile.*hors bornes/);
});

test("historical data cannot shift probabilities while calibration is suspended", () => {
  const plain = moteurCentral({ home: team(), away: team() });
  const withHistory = moteurCentral({
    home: team(),
    away: team(),
    calibration: {
      fiabilite: {
        totalPronostics: 100,
        marches: [{
          marche: "home",
          echantillon: 100,
          misesCotees: 100,
          reussite: 90,
          probabiliteMoyenne: 40,
          roi: 12,
          statut: "évaluable",
        }],
      },
    },
  });

  assert.equal(withHistory.probabilities.home, plain.probabilities.home);
  assert.equal(withHistory.calibrationDiagnostics.appliedCount, 0);
  assert.match(withHistory.calibrationDiagnostics.status, /suspendue/);
});

test("Asian quarter handicaps settle half-wins and half-losses correctly", () => {
  assert.equal(asianHelpers.asianSettlementResult(0, 0.25), 0.5);
  assert.equal(asianHelpers.asianSettlementResult(0, -0.25), -0.5);
  assert.equal(asianHelpers.asianSettlementResult(0, 0), 0);

  const result = moteurCentral({
    home: team({ goalsFor: 2.2, goalsAgainst: 0.8, xg: 2.1, xga: 0.9 }),
    away: team({ goalsFor: 0.8, goalsAgainst: 2.2, xg: 0.9, xga: 2.1 }),
    odds: { "ah:home:0.25": 1.2, "ah:home:-0.25": 2 },
  });
  const halfWin = result.markets.find((market) => market.key === "ah:home:0.25");
  const halfLoss = result.markets.find((market) => market.key === "ah:home:-0.25");

  assert.ok(halfWin.settlement.halfWin > 0);
  assert.ok(halfLoss.settlement.halfLoss > 0);
  assert.equal(halfWin.pushProbability, 0);
  assert.equal(halfLoss.pushProbability, 0);

  for (const market of [halfWin, halfLoss]) {
    const outcome = Object.fromEntries(Object.entries(market.settlement).map(([key, value]) => [key, value / 100]));
    const expectedEv = outcome.win * (market.odd - 1)
      + outcome.halfWin * (market.odd - 1) / 2
      - outcome.halfLoss / 2
      - outcome.loss;
    assert.ok(Math.abs(market.ev / 100 - expectedEv) < 0.0002);
  }

  const outcome = Object.fromEntries(Object.entries(halfWin.settlement).map(([key, value]) => [key, value / 100]));
  const stake = halfWin.kellyFullPct / 100;
  const derivative = outcome.win * (halfWin.odd - 1) / (1 + stake * (halfWin.odd - 1))
    + outcome.halfWin * (halfWin.odd - 1) / 2 / (1 + stake * (halfWin.odd - 1) / 2)
    - outcome.halfLoss / 2 / (1 - stake / 2)
    - outcome.loss / (1 - stake);
  assert.ok(stake > 0 && stake < 0.5);
  assert.ok(Math.abs(derivative) < 0.001);
});

test("migrates previously settled quarter-handicap draws", async () => {
  const history = [{
    settled: true,
    score: "0-0",
    candidates: [
      { key: "ah:home:-0.25", odd: 2, won: null, push: true, payout: 1 },
      { key: "ah:home:0.25", odd: 2, won: null, push: true, payout: 1 },
    ],
  }];
  let saved;
  const env = {
    DB: {
      get: async () => JSON.stringify(history),
      put: async (_key, value) => { saved = JSON.parse(value); },
    },
  };

  await updatePredictionHistory(env, []);
  assert.equal(saved[0].candidates[0].won, false);
  assert.equal(saved[0].candidates[0].push, undefined);
  assert.equal(saved[0].candidates[0].payout, 0.5);
  assert.equal(saved[0].candidates[1].won, true);
  assert.equal(saved[0].candidates[1].push, undefined);
  assert.equal(saved[0].candidates[1].payout, 1.5);
});

test("Asian settlements without valid odds do not store invalid returns", () => {
  const candidate = { key: "ah:home:0.25" };
  asianHelpers.settleAsianPrediction(candidate, 0, 0);

  assert.equal(candidate.won, true);
  assert.equal(candidate.payout, null);
});

test("analysis JSON body is parsed within the byte limit", async () => {
  const requestWith = (text) => ({
    body: new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode(text));
        controller.close();
      },
    }),
  });
  const parsed = await parseJsonLimited(requestWith('{"ok":true}'), 64);
  const tooLarge = await parseJsonLimited(requestWith('{"ok":true}'), 4);

  assert.equal(parsed.ok, true);
  assert.equal(parsed.value.ok, true);
  assert.equal(tooLarge.status, 413);
});
