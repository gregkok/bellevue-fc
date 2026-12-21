import { clubDate, rankCupTeams, rankPlayers } from './content.mjs?v=fe25f75341b8';
import { setupGallery } from './gallery.mjs?v=f788aab46cf0';

const byId = id => document.getElementById(id);
const joinFormUrl = 'https://docs.google.com/forms/d/e/1FAIpQLSdPeQCVel3VL_6kfFlUK4VdT3aC5kJqm5q2kiCgV-GPtWM2gw/viewform';
const textEntities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, character => textEntities[character]);
const safeUrl = value => /^(https?:\/\/|\.\/)/i.test(value ?? '') ? value : '';
const dateFormat = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'UTC' });
const formatDate = date => dateFormat.format(new Date(date));
const arrow = '<svg aria-hidden="true"><use href="#arrow"/></svg>';

async function fetchContent(name) {
    const response = await fetch(`./data/${name}.json`, { cache: 'no-cache' });
    if (!response.ok) throw new Error(`Could not load ${name} (${response.status})`);
    return response.json();
}

byId('current-year').textContent = clubDate().slice(0, 4);

// Section links take visitors directly to each tab, including on a shared URL.
const tabs = [...document.querySelectorAll('[role=tab]')];
const updates = byId('updates');
const links = [...document.querySelectorAll('a[href^="#"]')];
function selectPanel(value) {
    for (const tab of tabs) {
        const panel = byId(tab.getAttribute('aria-controls'));
        const active = panel.id === value;
        tab.setAttribute('aria-selected', String(active));
        tab.tabIndex = active ? 0 : -1;
        panel.hidden = !active;
    }
}
function followLink() {
    const target = location.hash.slice(1);
    const tab = tabs.find(item => item.getAttribute('aria-controls') === target);
    if (!tab) return;
    selectPanel(target);
    updates.scrollIntoView({block:'start'});
    tab.focus({preventScroll:true});
}
for (const link of links) {
    link.addEventListener('click', event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        if (link.hash === location.hash && tabs.some(tab => '#' + tab.getAttribute('aria-controls') === link.hash)) {
            event.preventDefault();
            followLink();
        }
    });
}
window.addEventListener('hashchange', followLink);
if (location.hash) window.addEventListener('load', followLink, { once: true });
function activate(tab) {
    const target = tab.getAttribute('aria-controls');
    selectPanel(target);
    history.replaceState(null, '', '#' + target);
    tab.focus({preventScroll:true});
    // A shorter panel may leave the tab bar above the viewport.
    if (updates.getBoundingClientRect().top < document.querySelector('header').offsetHeight) {
        updates.scrollIntoView({block:'start'});
    }
}
tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => activate(tab));
    tab.addEventListener('keydown', event => {
        const destinations = {
            ArrowLeft: (index + tabs.length - 1) % tabs.length,
            ArrowRight: (index + 1) % tabs.length,
            Home: 0,
            End: tabs.length - 1
        };
        if (!Object.hasOwn(destinations, event.key)) return;
        event.preventDefault();
        activate(tabs[destinations[event.key]]);
    });
});

setupGallery();

// Expand long lists in place. Keep focus on the control when the list is collapsed.
function showMore(button, items, count, label, collapseLabel) {
    if (items.length <= count) return;
    button.hidden = false;
    function update(expanded) {
        for (const item of items.slice(count)) item.hidden = !expanded;
        button.setAttribute('aria-expanded', expanded);
        button.querySelector('span').textContent = expanded ? collapseLabel : label;
    }
    update(false);
    button.addEventListener('click', () => {
        const expanded = button.getAttribute('aria-expanded') === 'true';
        update(!expanded);
        if (expanded) button.scrollIntoView({ block: 'nearest' });
        else items[count].scrollIntoView({ block: 'nearest' });
    });
}

function limitList(container, selector, count, label) {
    const items = [...container.querySelectorAll(selector)];
    if (items.length <= count) return;
    container.insertAdjacentHTML('beforeend', `<button class="more" aria-controls="${container.id}"><span></span>${arrow}</button>`);
    showMore(container.lastElementChild, items, count, label, 'Show fewer');
}

// News and article reader
const newsContainer = byId('news-container');
const modal = byId('news-modal');

function renderNews(items) {
    const articles = [...items].sort((a, b) => b.date.localeCompare(a.date));
    newsContainer.innerHTML = articles.map((news, index) => {
        const image = safeUrl(news.image);
        return `
            <article class="story">
                <div class="thumb">
                    ${image ? `<img src="${escapeHtml(image)}" alt="" loading="lazy">`
                        : '<img class="fallback" src="./assets/favicon/web-app-manifest-192x192.png" alt="">'}
                </div>
                <div>
                    <div class="meta"><span>${escapeHtml(news.category)}</span><time datetime="${escapeHtml(news.date)}">${formatDate(news.date)}</time></div>
                    <h3><button data-news-index="${index}" aria-haspopup="dialog">${escapeHtml(news.title)}</button></h3>
                </div>
                ${arrow}
            </article>`;
    }).join('') || '<p>No news has been published yet.</p>';
    showMore(byId('more-news'), [...newsContainer.children], 3, 'View all news', 'Show latest');
    newsContainer.addEventListener('click', event => {
        const button = event.target.closest('[data-news-index]');
        if (button) openNewsModal(articles[button.dataset.newsIndex]);
    });
}

function openNewsModal(news) {
    const image = byId('news-modal-image');
    const url = safeUrl(news.image);
    image.hidden = !url;
    image.alt = news.imageAlt ?? '';
    if (url) image.src = url;
    byId('news-modal-category').textContent = news.category;
    byId('news-modal-date').dateTime = news.date;
    byId('news-modal-date').textContent = formatDate(news.date);
    byId('news-modal-title').textContent = news.title;
    byId('news-modal-body').textContent = news.content || news.summary;
    byId('news-modal-photos').innerHTML = (news.photos ?? []).map(photo => `
        <figure>
            <img src="${escapeHtml(safeUrl(photo.src))}" alt="${escapeHtml(photo.alt)}">
            <figcaption>${escapeHtml(photo.caption)}</figcaption>
        </figure>`).join('');

    const actions = byId('news-modal-actions');
    const expired = news.expirationDate && news.expirationDate < clubDate();
    const link = safeUrl(news.buttonLink);
    actions.replaceChildren();
    if (news.buttonName) {
        if (expired || !link) {
            actions.innerHTML = `<button class="button" disabled>${expired ? 'Registration closed' : 'Registration opens shortly'}</button>`;
        } else {
            actions.innerHTML = `<a class="button navy" href="${escapeHtml(link)}" target="_blank" rel="noopener noreferrer">${escapeHtml(news.buttonName)} ${arrow}</a>`;
        }
    }
    modal.showModal();
    modal.scrollTop = 0;
}

byId('close-news-modal').addEventListener('click', () => modal.close());
modal.addEventListener('click', event => {
    if (event.target === modal) modal.close();
});
modal.addEventListener('close', () => byId('news-modal-image').removeAttribute('src'));

// Matches and events
const future = byId('future-events-container');
const past = byId('past-events-container');
const upcomingButton = byId('tab-future');
const pastButton = byId('tab-past');

function selectPast(showPast) {
    upcomingButton.setAttribute('aria-pressed', !showPast);
    pastButton.setAttribute('aria-pressed', showPast);
    future.hidden = showPast;
    past.hidden = !showPast;
}
upcomingButton.addEventListener('click', () => selectPast(false));
pastButton.addEventListener('click', () => selectPast(true));

function eventRow(event, isPast) {
    const [day, month, year] = event.date ? formatDate(event.date).split(' ') : [];
    const map = safeUrl(event.mapsLink);
    const location = map
        ? `<a target="_blank" rel="noopener" href="${escapeHtml(map)}">${escapeHtml(event.location) || 'View map'}</a>`
        : escapeHtml(event.location);
    const time = [event.startTime, event.endTime].filter(Boolean).join('–');
    const info = [escapeHtml(time), location, !isPast && escapeHtml(event.fee)].filter(Boolean).join(' · ');
    const join = safeUrl(event.joinForm) || (event.type !== 'Match' ? joinFormUrl : '');
    const description = event.description === 'Friendly football match played at '+event.location+'.' ? '' : event.description;
    const photos = (event.images ?? []).map(safeUrl).filter(Boolean);
    return `
        <article class="event">
            ${day ? `<time datetime="${escapeHtml(event.date)}"><strong>${day}</strong> ${month} ${year}</time>` : '<span class="type">Date<br>TBC</span>'}
            <div class="details">
                <span class="type">${escapeHtml(event.type)}</span>
                <h3>${escapeHtml(event.title === 'Match at ' + event.location ? 'Friendly match' : event.title)}</h3>
                ${info ? `<p>${info}</p>` : ''}
                ${description ? `<p>${escapeHtml(description)}</p>` : ''}
                ${!isPast && join ? `<a class="button navy" href="${escapeHtml(join)}" target="_blank" rel="noopener">Join event ${arrow}</a>` : ''}
                ${photos.length ? `<div class="gallery">${photos.map((src, index) =>
                    `<a href="${escapeHtml(src)}" target="_blank" rel="noopener"><img src="${escapeHtml(src)}" alt="Event photo ${index + 1}" width="88" height="66" loading="lazy"></a>`
                ).join('')}</div>` : ''}
            </div>
        </article>`;
}

function renderEvents(events, editions) {
    const today = clubDate();
    const byDateAndTime = (a, b) =>
        (a.date ?? '9999-12-31').localeCompare(b.date ?? '9999-12-31') ||
        (a.startTime ?? '').localeCompare(b.startTime ?? '');
    const next = events.filter(event => !event.date || event.date >= today).sort(byDateAndTime);
    const tournaments = editions.map(cup => ({
        ...cup, type: 'Tournament', description: cup.winner ? `Winners · ${cup.winner}` : ''
    }));
    const previous = [...events, ...tournaments].filter(event => event.date && event.date < today)
        .sort((a, b) => byDateAndTime(b, a));
    future.innerHTML = next.map(event => eventRow(event, false)).join('') || `
        <div class="empty">
            <svg aria-hidden="true"><use href="#calendar"/></svg>
            <h3>No upcoming events yet</h3>
            <p><a href="#contact">Contact the club</a> to ask about the next friendly.</p>
        </div>`;
    past.innerHTML = previous.map(event => eventRow(event, true)).join('') || '<p>No past events recorded yet.</p>';
    limitList(future, '.event', 3, 'View all upcoming events');
    limitList(past, '.event', 3, 'View all past events');
}

// Cup titles and archive
function cupRow(cup, recap) {
    const title = escapeHtml(cup.title);
    const edition = cup.date ? `${title} ${escapeHtml(cup.date.slice(0, 4))}` : title;
    const date = cup.date ? `<time datetime="${escapeHtml(cup.date)}">${formatDate(cup.date)}</time>` : '';
    const compact = !cup.winner && !cup.highlight && !recap;
    const thumbnail = !compact && safeUrl(cup.photo || recap?.image);
    const media = safeUrl(cup.photo || cup.poster);
    let action = '';
    if (recap) {
        action = `<button data-recap="${escapeHtml(recap.id)}" aria-haspopup="dialog"
            aria-label="Read recap for ${edition}">Read recap ${arrow}</button>`;
    } else if (media) {
        const label = cup.photo ? 'View photo' : 'View poster';
        action = `<a href="${escapeHtml(media)}" target="_blank" rel="noopener"
            aria-label="${label} for ${edition}">${label} ${arrow}</a>`;
    }
    return `
        <article class="cup${compact ? ' compact' : ''}">
            ${thumbnail ? `<div class="thumb"><img src="${escapeHtml(thumbnail)}" loading="lazy" alt=""></div>` : ''}
            <div>
                <div class="meta"><span>${title}</span>${date}</div>
                ${cup.winner ? `<h3>${escapeHtml(cup.winner)}</h3>` : ''}
                ${cup.highlight ? `<p>${escapeHtml(cup.highlight)}</p>` : ''}
                ${action}
            </div>
        </article>`;
}

function renderCups(cups, articles) {
    const teams = rankCupTeams(cups);
    const notes = cups.unassignedTitles.map(({ team, titles }) =>
        `${escapeHtml(team)}’s total includes ${escapeHtml(titles)} earlier ${titles === 1 ? 'win' : 'wins'} with no dates on record.`
    );
    byId('cup-standings').innerHTML = teams.length ? `
        <table aria-label="Cup titles by team">
            <thead><tr><th scope="col">#</th><th scope="col">Team</th><th scope="col">Latest win</th><th scope="col">Titles</th></tr></thead>
            <tbody>${teams.map(({ team, titles, latest, rank }) => `
                <tr data-rank="${rank}"><td>${rank}</td><td>${escapeHtml(team)}</td><td>${latest ? formatDate(latest) : '—'}</td><td>${escapeHtml(titles)}</td></tr>
            `).join('')}</tbody>
        </table>
        <p>Each title goes to the team name used on the day. ${notes.join(' ')}</p>` : '<p>No winners recorded yet.</p>';

    const archive = byId('cup-history');
    const byArticleId = new Map(articles.map(article => [article.id, article]));
    archive.innerHTML = cups.editions.map(cup => cupRow(cup, byArticleId.get(cup.recapId))).join('')
        || '<p>No Cups recorded yet.</p>';
    limitList(archive, '.cup', 2, 'View all Cups');
    archive.addEventListener('click', event => {
        const button = event.target.closest('[data-recap]');
        if (button) openNewsModal(byArticleId.get(button.dataset.recap));
    });
}

// Player standings
const refresh = byId('reload-leaderboard');
async function loadLeaderboard() {
    const container = byId('leaderboard-container');
    const latestPlayer = byId('latest-player');
    refresh.disabled = true;
    latestPlayer.hidden = true;
    container.textContent = 'Loading standings…';
    try {
        const data = await fetchContent('leaderboard');
        const latest = Object.values(data.polls).sort((a, b) => b.date.localeCompare(a.date))[0];
        const rows = rankPlayers(data).map(({ player, wins, totalVotes }, index) =>
            `<tr><td>${index + 1}</td><td>${escapeHtml(player)}</td><td>${escapeHtml(wins)}</td><td>${escapeHtml(totalVotes)}</td></tr>`
        );
        container.innerHTML = rows.length ? `
            <table aria-label="Player of the week standings">
                <thead><tr><th scope="col">#</th><th scope="col">Player</th><th scope="col">Wins</th><th scope="col">Votes</th></tr></thead>
                <tbody>${rows.join('')}</tbody>
            </table>` : '<p>No results yet.</p>';
        limitList(container, 'tbody tr', 5, 'View full leaderboard');
        if (latest) {
            latestPlayer.textContent = `Latest winner · ${latest.winner} · ${formatDate(latest.date)}`;
            latestPlayer.hidden = false;
        }
    } catch (error) {
        container.textContent = 'Standings are temporarily unavailable. Try refreshing.';
        console.error(error);
    } finally {
        refresh.disabled = false;
    }
}

// A missing recap or Cup archive should not hide the rest of the board.
const news = fetchContent('news');
const cups = fetchContent('cups');
news.then(renderNews).catch(error => {
    newsContainer.textContent = 'News is temporarily unavailable.';
    console.error(error);
});
Promise.all([cups, news.catch(() => [])]).then(([records, articles]) => {
    renderCups(records, articles);
}).catch(error => {
    byId('cup-standings').textContent = 'Cup records are temporarily unavailable.';
    console.error(error);
});
Promise.all([fetchContent('events'), cups.catch(() => null)]).then(([events, records]) => {
    renderEvents(events, records?.editions ?? []);
}).catch(error => {
    future.textContent = past.textContent = 'Events are temporarily unavailable.';
    console.error(error);
});
refresh.addEventListener('click', loadLeaderboard);
loadLeaderboard();
