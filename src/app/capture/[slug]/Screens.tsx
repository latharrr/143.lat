// Recreated screens. Every name, number and message here is anonymised.

function Autopilot() {
  return (
    <div className="cap cap-tg">
      <aside className="tg-side">
        <p className="tg-h">Chats</p>
        {[['Post autopilot', 'Draft 2 is ready for review', true], ['Story bank', 'Your own stories, cited per post', false], ['Scheduler', 'Stopped 13 Nov 2026', false]].map(([n, s, on]) => (
          <div key={n as string} className={`tg-chat ${on ? 'on' : ''}`}><i>{(n as string)[0]}</i><div><b>{n}</b><span>{s}</span></div></div>
        ))}
      </aside>
      <main className="tg-main">
        <header className="tg-top"><b>Post autopilot</b><span>bot</span></header>
        <div className="tg-thread">
          <p className="tg-day">Monday</p>
          <p className="b out">Brief: what a read-only AI analyst can and cannot do</p>
          <p className="b in">Matched 2 stories from your bank:<br />· The query that was blocked before it ran<br />· Answers sent to the team chat each morning</p>
          <div className="b in card">
            <p className="tg-k">Draft A · 164 words</p>
            <p>The most useful thing our analyst ever did was refuse to run a query. It only gets a read-only role, and every SQL statement is parsed before it runs…</p>
          </div>
          <div className="b in card"><p className="tg-k">Grounding check</p><ul className="tg-checks"><li className="ok">✓ “read-only role” matches story #31</li><li className="ok">✓ No invented numbers</li></ul></div>
          <p className="b in btns"><span className="go">✓ Post this</span><span>Edit</span><span>Draft B</span><span>Skip</span></p>
          <p className="b out">Post this</p>
          <p className="b in">Posted. Link saved to the story bank.</p>
          <p className="tg-day">Today</p>
          <p className="b out">Brief: why small teams should automate follow-ups</p>
          <p className="b in">Matched 3 stories from your bank:<br />· Lead replies that waited two days<br />· The weekly report nobody opened<br />· Moving a team off a shared spreadsheet</p>
          <p className="b in">Writing two drafts in your voice…</p>
          <div className="b in card">
            <p className="tg-k">Draft A · 182 words</p>
            <p>A lead once waited two days for a reply. Nobody was lazy. The follow-up just lived in someone’s head. We moved it into a workflow: every new enquiry gets a reply in minutes and a reminder after a day…</p>
          </div>
          <div className="b in card">
            <p className="tg-k">Grounding check</p>
            <ul className="tg-checks">
              <li className="ok">✓ “two days for a reply” matches story #12</li>
              <li className="ok">✓ “reply in minutes” matches story #12</li>
              <li className="ok">✓ No invented numbers</li>
              <li className="no">✕ Removed: “doubled our revenue” (no source)</li>
            </ul>
          </div>
          <div className="b in card cover"><div className="tg-cover"><span>Follow-ups shouldn’t depend on memory.</span></div><p className="tg-k">Cover image · 1200 × 1200</p></div>
          <p className="b in btns"><span className="go">✓ Post this</span><span>Edit</span><span>Draft B</span><span>Skip</span></p>
          <p className="b out">Post this</p>
          <p className="b in">Scheduled. I’ll send the link once it is posted.</p>
        </div>
        <div className="tg-input">Write a brief…</div>
      </main>
    </div>
  );
}

export const SCREENS = { 'linkedin-autopilot': Autopilot };
