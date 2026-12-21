import assert from 'node:assert/strict';
import test from 'node:test';
import { rankCupTeams } from '../assets/js/content.mjs';

test('Cup standings combine earlier titles and known results without counting missing winners', () => {
    const records = {
        unassignedTitles: [{ team: 'Town United', titles: 2 }],
        editions: [
            { winner: 'Rovers', date: '2026-11-29' },
            { winner: ' Town  United ', date: '2026-10-03' },
            { title: 'Earlier edition' },
            { title: 'Cup without a result' }
        ]
    };
    const expected = [
        { team: 'Town United', titles: 3, latest: '2026-10-03', rank: 1 },
        { team: 'Rovers', titles: 1, latest: '2026-11-29', rank: 2 }
    ];
    assert.deepEqual(rankCupTeams(records), expected);

    // Assigning one earlier title to its edition preserves the total and latest win.
    records.unassignedTitles[0].titles--;
    records.editions[2].winner = 'town united';
    assert.deepEqual(rankCupTeams(records), expected);
});

test('Teams with the same title count share a rank and sort by name', () => {
    assert.deepEqual(rankCupTeams({
        unassignedTitles: [],
        editions: [
            { winner: 'United' }, { winner: 'Rovers' }, { winner: 'City' },
            { winner: 'United' }, { winner: 'Rovers' }
        ]
    }), [
        { team: 'Rovers', titles: 2, rank: 1 },
        { team: 'United', titles: 2, rank: 1 },
        { team: 'City', titles: 1, rank: 3 }
    ]);
});
