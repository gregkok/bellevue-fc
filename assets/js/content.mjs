const clubCalendar = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Europe/Stockholm',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
});

export function clubDate(now = new Date()) {
    return clubCalendar.format(now);
}

export function playerKey(name) {
    return name.trim().replace(/\s+/g, ' ').normalize('NFC').toLowerCase();
}

export function rankPlayers({ historicalTotals, polls }) {
    const standings = new Map(
        historicalTotals.map(player => [playerKey(player.player), { ...player }])
    );

    for (const { winner, votes } of Object.values(polls)) {
        const winnerKey = playerKey(winner);
        for (const { player, count } of votes) {
            const key = playerKey(player);
            const totals = standings.get(key) ?? { player, wins: 0, totalVotes: 0 };
            totals.totalVotes += count;
            totals.wins += Number(key === winnerKey);
            standings.set(key, totals);
        }
    }

    return [...standings.values()].sort((a, b) =>
        b.wins - a.wins || b.totalVotes - a.totalVotes || a.player.localeCompare(b.player)
    );
}
