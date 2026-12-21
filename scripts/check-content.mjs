import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, stat, writeFile } from 'node:fs/promises';
import { nameKey } from '../assets/js/content.mjs';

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

// GitHub Pages caches scripts and styles separately from the page that uses them.
async function checkAssetVersions(path) {
    const file = new URL(path, root);
    const source = await readFile(file, 'utf8');
    let updated = source;
    const assets = /(["'])(\.\/[\w./-]+\.(?:css|mjs))(?:\?v=[\w.-]+)?\1/g;
    for (const [reference, quote, asset] of source.matchAll(assets)) {
        const bytes = await readFile(new URL(asset, file));
        const version = createHash('sha256').update(bytes).digest('hex').slice(0, 12);
        updated = updated.replace(reference, `${quote}${asset}?v=${version}${quote}`);
    }
    if (updated === source) return;
    assert(process.argv.includes('--update-assets'),
        `${path} has stale asset URLs. Run node scripts/check-content.mjs --update-assets`);
    await writeFile(file, updated);
}

const [events, news, leaderboard, cups] = await Promise.all(['events', 'news', 'leaderboard', 'cups'].map(read));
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
    for (const field of ['content', 'buttonName', 'imageAlt']) {
        assert(article[field] === undefined || text(article[field]), `${label}: invalid ${field}`);
    }
    assert(article.expirationDate === undefined || isDate(article.expirationDate), `${label}: invalid expiration date`);
    assert(article.buttonLink === undefined || text(article.buttonName), `${label}: missing button label`);
    await checkLink(article.image, `${label} image`);
    assert(article.photos === undefined || Array.isArray(article.photos), `${label}: expected a photo list`);
    for (const photo of article.photos ?? []) {
        assert([photo.src, photo.alt, photo.caption].every(text), `${label}: expected photo source, alt text and caption`);
        await checkLink(photo.src, `${label} photo`);
    }
    await checkLink(article.buttonLink, `${label} button`);
}

assert(object(cups) && Array.isArray(cups.editions) && Array.isArray(cups.unassignedTitles),
    'Cups require editions and unassigned titles');
unique([...events, ...cups.editions].map(event => event.id), 'Cup and event IDs must be unique');
for (const { team, titles } of cups.unassignedTitles) {
    assert(text(team) && count(titles) && titles > 0, 'Invalid unassigned Cup titles');
}
unique(cups.unassignedTitles.map(({ team }) => nameKey(team)), 'Duplicate unassigned Cup titles');
for (const cup of cups.editions) {
    const label = `Cup ${cup.id}`;
    assert(id(cup.id) && text(cup.title), `${label}: expected ID and title`);
    assert(cup.date === undefined || isDate(cup.date), `${label}: invalid date`);
    for (const field of ['winner', 'highlight', 'location']) {
        assert(cup[field] === undefined || text(cup[field]), `${label}: invalid ${field}`);
    }
    if (cup.recapId !== undefined) {
        assert(news.some(article => article.id === cup.recapId), `${label}: unknown news recap`);
    }
    await checkLink(cup.poster, `${label} poster`);
    await checkLink(cup.photo, `${label} photo`);
}

assert(object(leaderboard) && Array.isArray(leaderboard.historicalTotals) && object(leaderboard.polls),
    'Leaderboard requires historical totals and a poll object keyed by match ID');
for (const { player, wins, totalVotes } of leaderboard.historicalTotals) {
    assert(text(player) && count(wins) && count(totalVotes) && totalVotes >= wins, 'Invalid historical leaderboard row');
}
unique(leaderboard.historicalTotals.map(({ player }) => nameKey(player)), 'Historical player names must be unique');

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
    unique(poll.votes.map(({ player }) => nameKey(player)), `${label}: duplicate candidates`);
    const winner = poll.votes.find(({ player }) => nameKey(player) === nameKey(poll.winner));
    assert(winner && winner.count > 0 && poll.votes.every(({ count }) => count <= winner.count),
        `${label}: winner must be a candidate with the highest positive vote count`);
}

// Resolve imported modules before computing the version of the script in the HTML.
await checkAssetVersions('assets/js/site.mjs');
await checkAssetVersions('index.html');
console.log(`Checked ${events.length} events, ${cups.editions.length} Cups, ${news.length} articles, ${leaderboard.historicalTotals.length} historical standings and ${Object.keys(leaderboard.polls).length} match polls.`);
