import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { playerKey } from '../assets/js/content.mjs';

const root = new URL('../', import.meta.url);
const read = async name => JSON.parse(await readFile(new URL(`data/${name}.json`, root), 'utf8'));
const count = value => Number.isSafeInteger(value) && value >= 0;
const text = value => typeof value === 'string' && value.trim().length > 0;
const id = value => text(value) && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
const time = value => typeof value === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);

function isDate(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const parsed = new Date(value);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function unique(values, message) {
    assert.equal(new Set(values).size, values.length, message);
}

async function checkLink(value, label) {
    if (value === undefined) return;
    assert(text(value) && /^(https?:\/\/|\.\/)/i.test(value), `${label}: expected a web URL or ./ path`);
    const url = new URL(value, root);
    if (value.startsWith('./')) {
        assert(url.href.startsWith(root.href), `${label}: local path must stay inside the site`);
        assert((await stat(url)).isFile(), `${label}: local path must point to a file`);
    }
}

const [events, news, leaderboard] = await Promise.all(['events', 'news', 'leaderboard'].map(read));
assert(Array.isArray(events) && Array.isArray(news), 'Events and news must be arrays');
unique(events.map(event => event.id), 'Event IDs must be unique');
unique(news.map(article => article.id), 'Article IDs must be unique');

for (const event of events) {
    const label = `Event ${event.id}`;
    assert(id(event.id) && text(event.title) && text(event.type), `${label}: expected ID, title and type`);
    assert(event.date === null || isDate(event.date), `${label}: expected a date (YYYY-MM-DD) or null`);
    for (const field of ['startTime', 'endTime']) {
        assert(event[field] === undefined || time(event[field]), `${label}: invalid ${field}`);
    }
    for (const field of ['location', 'description', 'fee']) {
        assert(event[field] === undefined || text(event[field]), `${label}: invalid ${field}`);
    }
    await checkLink(event.mapsLink, `${label} map`);
    await checkLink(event.joinForm, `${label} registration`);
    assert(event.images === undefined || Array.isArray(event.images), `${label}: expected an image list`);
    for (const image of event.images ?? []) {
        assert(text(image), `${label}: empty gallery image`);
        await checkLink(image, `${label} gallery image`);
    }
}

for (const article of news) {
    const label = `News ${article.id}`;
    assert(id(article.id) && isDate(article.date), `${label}: expected ID and publication date`);
    assert([article.title, article.category, article.summary].every(text), `${label}: expected title, category and summary`);
    for (const field of ['content', 'buttonName']) {
        assert(article[field] === undefined || text(article[field]), `${label}: invalid ${field}`);
    }
    assert(article.expirationDate === undefined || isDate(article.expirationDate), `${label}: invalid expiration date`);
    assert(article.buttonLink === undefined || text(article.buttonName), `${label}: missing button label`);
    await checkLink(article.image, `${label} image`);
    await checkLink(article.buttonLink, `${label} button`);
}

assert(object(leaderboard) && Array.isArray(leaderboard.historicalTotals) && object(leaderboard.polls),
    'Leaderboard requires historical totals and a poll object keyed by match ID');
for (const { player, wins, totalVotes } of leaderboard.historicalTotals) {
    assert(text(player) && count(wins) && count(totalVotes) && totalVotes >= wins, 'Invalid historical leaderboard row');
}
unique(leaderboard.historicalTotals.map(({ player }) => playerKey(player)), 'Historical player names must be unique');

const eventsById = new Map(events.map(event => [event.id, event]));
for (const [matchId, poll] of Object.entries(leaderboard.polls)) {
    const label = `Poll ${matchId}`;
    assert(id(matchId) && object(poll) && isDate(poll.date), `${label}: expected a match ID and date`);
    assert(!eventsById.has(matchId) || eventsById.get(matchId).date === poll.date, `${label}: event date differs`);
    assert.deepEqual(Object.keys(poll).sort(), ['date', 'votes', 'winner'], `${label}: expected date, votes and winner only`);
    assert(text(poll.winner) && Array.isArray(poll.votes) && poll.votes.length, `${label}: expected winner and vote totals`);
    for (const candidate of poll.votes) {
        assert(object(candidate) && text(candidate.player) && count(candidate.count), `${label}: invalid candidate tally`);
        assert.deepEqual(Object.keys(candidate).sort(), ['count', 'player'], `${label}: only aggregate candidate counts belong here`);
    }
    unique(poll.votes.map(({ player }) => playerKey(player)), `${label}: duplicate candidates`);
    const winner = poll.votes.find(({ player }) => playerKey(player) === playerKey(poll.winner));
    assert(winner && winner.count > 0 && poll.votes.every(({ count }) => count <= winner.count),
        `${label}: winner must be a candidate with the highest positive vote count`);
}

console.log(`Checked ${events.length} events, ${news.length} articles, ${leaderboard.historicalTotals.length} historical standings and ${Object.keys(leaderboard.polls).length} match polls.`);
