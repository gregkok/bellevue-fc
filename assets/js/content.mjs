const clubCalendar = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Europe/Stockholm',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
});

export function clubDate(now = new Date()) {
    return clubCalendar.format(now);
}

export function nameKey(name) {
    return name.trim().replace(/\s+/g, ' ').normalize('NFC').toLowerCase();
}

export function rankPlayers({ historicalTotals, polls }) {
    const standings = new Map(
        historicalTotals.map(player => [nameKey(player.player), { ...player }])
    );

    for (const { winner, votes } of Object.values(polls)) {
        const winnerKey = nameKey(winner);
        for (const { player, count } of votes) {
            const key = nameKey(player);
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

export function rankCupTeams({ unassignedTitles, editions }) {
    const standings = new Map(unassignedTitles.map(row => [nameKey(row.team), { ...row }]));
    for (const { winner, date } of editions) {
        if (!winner) continue;
        const key = nameKey(winner);
        const row = standings.get(key) ?? { team: winner, titles: 0 };
        row.titles++;
        if (date && (!row.latest || date > row.latest)) row.latest = date;
        standings.set(key, row);
    }
    const teams = [...standings.values()].sort((a, b) => b.titles - a.titles || a.team.localeCompare(b.team));
    teams.forEach((team, index) => {
        const previous = teams[index - 1];
        team.rank = team.titles === previous?.titles ? previous.rank : index + 1;
    });
    return teams;
}
