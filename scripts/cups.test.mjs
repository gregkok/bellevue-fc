import assert from 'node:assert/strict';
import test from 'node:test';
import { rankCupTeams } from '../assets/js/content.mjs';

test('Cup standings combine earlier titles and known results without counting missing winners', () => {
    const records = {
        unassignedTitles: [{ team: 'Budget Munich', titles: 2 }],
        editions: [
            { winner: 'Dynamo', date: '2026-11-29' },
            { winner: ' Budget  Munich ', date: '2026-10-03' },
            { title: 'Earlier edition' },
            { title: 'Cup without a result' }
        ]
    };
    const expected = [
        { team: 'Budget Munich', titles: 3, latest: '2026-10-03' },
        { team: 'Dynamo', titles: 1, latest: '2026-11-29' }
    ];
    assert.deepEqual(rankCupTeams(records), expected);

    // Assigning one earlier title to its edition preserves the total and latest win.
    records.unassignedTitles[0].titles--;
    records.editions[2].winner = 'budget munich';
    assert.deepEqual(rankCupTeams(records), expected);
});

test('An undated win counts without inventing a date, and tied teams sort by name', () => {
    assert.deepEqual(rankCupTeams({
        unassignedTitles: [],
        editions: [{ winner: 'United' }, { winner: 'Rovers' }]
    }), [{ team: 'Rovers', titles: 1 }, { team: 'United', titles: 1 }]);
});
