import { useState } from 'react';
import { Link } from 'react-router-dom';
import { plain, post } from '../lib/api';
import type { NoteKey, PostPreview, Slide, Story } from '../core/story';
import { full, hours, MONTHS, plural, short } from '../lib/format';
import { at, Face, Fit, Line, Marquee, MiniPost, Odo, Shape, Words } from './bits';
import { agoLabel, bestTimes, change, DAYS, hourLabel } from './time';

export interface SlideCtx {
  story: Story;
  slide: Slide;
  beat: number; // for slides that reveal on tap (the roast)
  onSaveCard: () => void;
  onReplay: () => void;
  note: string | null;
  /** True only in the signed in player. Example and replay stories never call the API. */
  live?: boolean;
}

/** How long each entrance takes. The progress segment fills over the same time. */
export const ENTER_MS: Record<Slide['kind'], number> = {
  become: 1900,
  site: 1600,
  count: 1500,
  month: 1500,
  accounts: 1400,
  persona: 1500,
  forgotten: 1300,
  roast: 900,
  debt: 1500,
  turn: 1400,
  year: 1500,
  banger: 1400,
  versus: 1500,
  lanes: 1400,
  share: 1100,
};

const LIME = '#c8ff2e';
const BLUE = '#4d6bff';
const PINK = '#ff4f9a';
const MINT = '#38f2b0';
const VIOLET = '#a77bff';

export function accentOf(slide: Slide): string {
  switch (slide.kind) {
    case 'become':
    case 'count':
    case 'roast':
    case 'share':
      return LIME;
    case 'site':
      return BLUE;
    case 'month':
    case 'debt':
    case 'lanes':
      return PINK;
    case 'accounts':
    case 'year':
      return BLUE;
    case 'persona':
      return [VIOLET, MINT, PINK][(slide.index ?? 0) % 3];
    case 'forgotten':
    case 'turn':
      return MINT;
    case 'banger':
      return VIOLET;
    case 'versus':
      return PINK;
  }
}

export function SlideView(ctx: SlideCtx) {
  switch (ctx.slide.kind) {
    case 'become':
      return <Become story={ctx.story} />;
    case 'site':
      return <Site story={ctx.story} live={ctx.live} />;
    case 'count':
      return <ColdOpen story={ctx.story} />;
    case 'month':
      return <Month story={ctx.story} />;
    case 'accounts':
      return <Accounts story={ctx.story} />;
    case 'persona':
      return <PersonaSlide story={ctx.story} index={ctx.slide.index ?? 0} />;
    case 'forgotten':
      return <Forgotten story={ctx.story} />;
    case 'roast':
      return <Roast story={ctx.story} beat={ctx.beat} />;
    case 'debt':
      return <Debt story={ctx.story} />;
    case 'turn':
      return <Turn story={ctx.story} />;
    case 'year':
      return <Year story={ctx.story} />;
    case 'banger':
      return <Banger story={ctx.story} />;
    case 'versus':
      return <Versus story={ctx.story} />;
    case 'lanes':
      return <Lanes story={ctx.story} />;
    case 'share':
      return <Share {...ctx} />;
  }
}

/* ---------------------------------------------------------------- slides */

function ColdOpen({ story }: { story: Story }) {
  const s = story.saves;
  return (
    <div className="sl-body sl-cold">
      <Shape kind="ring" d={100} style={{ right: '-24cqw', top: '6cqh', width: '74cqw' }} />
      <p className="k">
        <Line d={150}>The pile</Line>
      </p>
      <p className="big">
        <Fit>
          <Odo text={full(s.read)} d={300} />
        </Fit>
      </p>
      <p className="h md">
        <Line d={600}>
          posts saved for <span className="ser">someday.</span>
        </Line>
      </p>
      <p className="k mt">
        <Line d={750}>
          {s.thisYear === s.read ? 'All' : full(s.thisYear)} of them written in {story.year}
        </Line>
      </p>
      {s.capped && (
        <p className="k sm">
          <Line d={850}>We read your latest {full(s.cap)}. Older ones stay put.</Line>
        </p>
      )}
      {story.smallPile && (
        <p className="k sm">
          <Line d={850}>A small pile. Here is what is in it.</Line>
        </p>
      )}
      <Note story={story} k="count" d={1000} />
    </div>
  );
}

/** The first slide: who your saves say you were trying to become, before any number. */
function Become({ story }: { story: Story }) {
  const ps = story.personas.slice(0, 4);
  return (
    <div className="sl-body sl-become">
      <Shape kind="ring" d={100} style={{ right: '-26cqw', top: '4cqh', width: '70cqw' }} />
      <div className="who">
        <Face src={story.user.avatar} name={story.user.name ?? story.user.handle} className="pop" style={at(120)} />
        <p className="k">
          <Line d={250}>@{story.user.handle} · {story.year}</Line>
        </p>
      </div>
      <h1 className="h lg">
        <Line d={350}>In {story.year}</Line>
        <Line d={460}>you were trying</Line>
        <Line d={570}>
          to <span className="ser acc">become</span>
        </Line>
      </h1>
      <ol className="drop">
        {ps.map((p, i) => (
          <li key={p.name} style={at(800 + i * 260)}>
            <span className="emo-s">{p.emoji}</span>
            <span className="ser">{p.name}</span>
          </li>
        ))}
      </ol>
      <div className="push" />
      <Note story={story} k="become" d={800 + ps.length * 260 + 150} />
      <p className="k sm">
        <Line d={900 + ps.length * 260 + 250}>Read from your bookmarks. Tap to see the proof.</Line>
      </p>
    </div>
  );
}

/** One line from the AI after the number, so the story sounds like it knows you. Hidden when there is none. */
function Note({ story, k, d }: { story: Story; k: NoteKey; d: number }) {
  const t = story.notes?.[k];
  if (!t) return null;
  return (
    <p className="note rise" style={at(d)}>
      <span className="note-bar" aria-hidden="true" />
      {t}
    </p>
  );
}

function Month({ story }: { story: Story }) {
  const s = story.saves;
  const m = s.busiestMonth!;
  const max = Math.max(1, ...s.months.map((x) => x.count));
  return (
    <div className="sl-body sl-month">
      <Shape kind="burst" d={150} style={{ right: '-16cqw', top: '10cqh', width: '58cqw' }} />
      <p className="k">
        <Line d={150}>Most of what you saved was written in</Line>
      </p>
      <p className="big month-word">
        <Line d={300}>
          <Fit>{MONTHS[m.month - 1]}</Fit>
        </Line>
      </p>
      <p className="h md">
        <Line d={550}>
          <span className="acc">{plural(m.count, 'save')}</span> from
        </Line>
        <Line d={650}>
          that month <span className="ser">alone.</span>
        </Line>
      </p>
      <div className="push" />
      <Bars months={s.months} peak={m.month} max={max} d={700} />
      <p className="k sm mt">
        <Line d={1200}>By the date each post was written. X keeps save dates to itself.</Line>
      </p>
    </div>
  );
}

function Bars({ months, peak, max, d, capped = [] }: { months: { month: number; count: number }[]; peak: number; max: number; d: number; capped?: number[] }) {
  return (
    <div className="bars" aria-hidden="true">
      {Array.from({ length: 12 }, (_, i) => {
        const c = months.find((x) => x.month === i + 1)?.count ?? 0;
        const isPeak = i + 1 === peak;
        const cap = capped.includes(i + 1);
        return (
          <span key={i} className={`bar${isPeak ? ' pk' : ''}`}>
            <span className="bar-f" style={at(d + i * 55, { ['--h' as string]: `${(c / max) * 100}%` })}>
              {(isPeak || cap) && c > 0 && <em style={at(d + 500 + i * 55)}>{cap ? '50+' : c}</em>}
            </span>
            <i>{MONTHS[i][0]}</i>
          </span>
        );
      })}
    </div>
  );
}

function Crown() {
  return (
    <svg className="crown" viewBox="0 0 64 44" style={at(750)} aria-hidden="true">
      <path d="M4 40 L8 10 L22 24 L32 4 L42 24 L56 10 L60 40 Z" />
      <circle cx="8" cy="10" r="4" />
      <circle cx="32" cy="4" r="4" />
      <circle cx="56" cy="10" r="4" />
    </svg>
  );
}

function Accounts({ story }: { story: Story }) {
  const [top, ...rest] = story.saves.topAuthors;
  return (
    <div className="sl-body sl-accounts">
      <p className="k">
        <Line d={100}>The account you saved the most</Line>
      </p>
      <div className="champ">
        <Shape kind="ring" d={200} style={{ left: '50%', top: '50%', width: '58cqw', marginLeft: '-29cqw', marginTop: '-29cqw' }} />
        <Face src={top.avatar} name={top.name ?? top.handle} className="pop xl" style={at(350)} />
        <Crown />
      </div>
      <p className="h lg center">
        <Line d={600}>
          <Fit>{top.name ?? `@${top.handle}`}</Fit>
        </Line>
      </p>
      <p className="k center">
        <Line d={700}>
          @{top.handle} <span className="dot">●</span> <b className="acc-t">{plural(top.count, 'save')}</b>
        </Line>
      </p>
      <div className="push" />
      {rest.length > 0 && (
        <ol className="runners">
          {rest.map((a, i) => (
            <li key={a.handle} className="rise" style={at(900 + i * 140)}>
              <span className="rank">{i + 2}</span>
              <Face src={a.avatar} name={a.name ?? a.handle} />
              <span className="rn">
                <b>{a.name ?? `@${a.handle}`}</b>
                <span>@{a.handle}</span>
              </span>
              <em>{a.count}</em>
            </li>
          ))}
        </ol>
      )}
      <Note story={story} k="accounts" d={1350} />
    </div>
  );
}

const DEAL = [
  { x: '-2cqw', y: '0cqw', r: '-4deg' },
  { x: '8cqw', y: '19cqw', r: '3deg' },
  { x: '1cqw', y: '38cqw', r: '-1.5deg' },
];

function PersonaSlide({ story, index }: { story: Story; index: number }) {
  const p = story.personas[index];
  const n = story.personas.length;
  return (
    <div className="sl-body sl-persona">
      <Shape kind={index % 2 ? 'burst' : 'disc'} d={100} style={{ left: '-12cqw', top: '4cqh', width: '52cqw' }} />
      <p className="k">
        <Line d={100}>{`Exhibit ${String.fromCharCode(65 + index)}`}</Line>
        <Line d={160} className="k-r">
          {index + 1} of {n}
        </Line>
      </p>
      <div className="emo pop" style={at(250)}>
        {p.emoji}
      </div>
      <h2 className="h lg ser pname">
        <Words text={p.name} d={500} step={70} />
      </h2>
      <p className="k mt">
        <Line d={750}>
          <b className="acc-t">{plural(p.postIds.length, 'save')}</b> prove it
        </Line>
      </p>
      <div className="push" />
      <div className="deal" style={{ height: `${30 + 19 * Math.max(0, Math.min(3, p.proof.length) - 1)}cqw` }}>
        {p.proof.slice(0, 3).map((post, i) => (
          <MiniPost
            key={post.id}
            post={post}
            clamp={i === Math.min(3, p.proof.length) - 1 ? 2 : 1}
            className="dealt"
            style={at(850 + i * 150, { ['--x' as string]: DEAL[i].x, ['--y' as string]: DEAL[i].y, ['--r' as string]: DEAL[i].r })}
          />
        ))}
      </div>
    </div>
  );
}

function Forgotten({ story }: { story: Story }) {
  const f = story.forgotten!;
  const post = f[0];
  return (
    <div className="sl-body sl-forgotten">
      <Shape kind="half" d={100} style={{ left: '-10cqw', right: '-10cqw', bottom: '-30cqw', height: '90cqw' }} />
      <p className="k">
        <Line d={100}>From the bottom of the pile</Line>
      </p>
      <h2 className="h xl">
        <Line d={200}>Posted</Line>
        <Line d={300}>
          <Fit>
            <span className="acc">{agoLabel(post.createdAt)}</span> ago.
          </Fit>
        </Line>
      </h2>
      <p className="h md ser">
        <Line d={500}>Still in your pile.</Line>
      </p>
      <div className="push" />
      <div className="dusty">
        <MiniPost post={post} clamp={5} className="lift" style={at(700)} foot={<span>{new Date(post.createdAt).toLocaleDateString('en', { month: 'long', day: 'numeric', year: 'numeric' })}</span>} />
        <span className="stamp" style={at(1050)}>
          Still here
        </span>
      </div>
      {f.length > 1 && (
        <p className="k mt center">
          <Line d={1150}>And {f.length - 1} more like it.</Line>
        </p>
      )}
      <Note story={story} k="forgotten" d={1250} />
    </div>
  );
}

function Roast({ story, beat }: { story: Story; beat: number }) {
  const lines = story.roast;
  const last = beat >= lines.length - 1;
  return (
    <div className="sl-body sl-roast">
      <Marquee text="True facts only" d={0} style={{ top: '12cqh', ['--r' as string]: '3deg' }} />
      {beat === 0 && (
        <span className="quote ser" aria-hidden="true">
          “
        </span>
      )}
      <ol className="roast">
        {lines.slice(0, beat).map((l, i) => (
          <li key={i} className="past">
            {l}
          </li>
        ))}
        <li key={`now${beat}`} className={`now${last ? ' last' : ''}`}>
          <Words text={lines[beat]} d={120} step={45} />
        </li>
      </ol>
      <p className="k mt">
        <span className="acc-t">
          {beat + 1} / {lines.length}
        </span>
        {!last && <span className="k-r">Tap for the next one</span>}
      </p>
    </div>
  );
}

function Debt({ story }: { story: Story }) {
  const { minutes } = story.reading;
  const L = story.links;
  const [num, unit] = hours(minutes).split(' ');
  return (
    <div className="sl-body sl-debt">
      <Shape kind="pill" d={100} style={{ right: '-20cqw', top: '14cqh', width: '70cqw', height: '30cqw' }} />
      {minutes > 0 ? (
        <>
          <p className="k">
            <Line d={100}>Reading you owe yourself</Line>
          </p>
          <p className="big">
            <Fit>
              <Odo text={num} d={250} />
              <span className="ser unit">{unit}</span>
            </Fit>
          </p>
        </>
      ) : (
        <p className="h xl">
          <Line d={100}>Your links,</Line>
          <Line d={200}>
            <span className="ser">checked.</span>
          </Line>
        </p>
      )}
      <div className="push" />
      <div className="rcpt" style={at(550)}>
        <p className="rc-h">Someday · reading receipt</p>
        <Row d={750} k="Posts in the pile" v={full(story.saves.read)} />
        {L.total > 0 && (
          <>
            <Row d={850} k="Links inside" v={full(L.total)} />
            <Row d={950} k="Still load" v={full(L.alive)} />
            <Row d={1050} k="Gone for good" v={full(L.dead)} hot />
            {L.blocked > 0 && <Row d={1150} k="Would not let us check" v={full(L.blocked)} />}
          </>
        )}
        {minutes > 0 && (
          <>
            <hr />
            <Row d={1250} k="Time owed" v={hours(minutes)} strong />
          </>
        )}
        <p className="rc-f">An estimate from the length of each post and its link</p>
      </div>
    </div>
  );
}

function Row({ k, v, d, hot, strong }: { k: string; v: string; d: number; hot?: boolean; strong?: boolean }) {
  return (
    <p className={`rc-r${hot ? ' hot' : ''}${strong ? ' strong' : ''}`} style={at(d)}>
      <span>{k}</span>
      <i />
      <b>{v}</b>
    </p>
  );
}

function Turn({ story }: { story: Story }) {
  const m = story.made!;
  return (
    <div className="sl-body sl-turn">
      <Shape kind="burst" d={100} style={{ right: '-18cqw', top: '6cqh', width: '62cqw' }} />
      <p className="k">
        <Line d={100}>Plot twist</Line>
      </p>
      <h2 className="h xl">
        <Line d={200}>You didn't</Line>
        <Line d={300}>just save.</Line>
        <Line d={420}>
          You <span className="ser acc">made.</span>
        </Line>
      </h2>
      <div className="push" />
      <p className="big">
        <Odo text={full(m.posts)} d={650} />
      </p>
      <p className="h md">
        <Line d={850}>posts of your own in {story.year}.</Line>
      </p>
      <div className="stats">
        {m.postsWithViews > 0 && <Stat d={1000} n={short(m.views)} k="views" />}
        <Stat d={1100} n={short(m.likes)} k="likes" />
        {m.busiestMonth && <Stat d={1200} n={MONTHS[m.busiestMonth.month - 1].slice(0, 3)} k="busiest" />}
      </div>
      <Note story={story} k="made" d={1350} />
    </div>
  );
}

function Stat({ n, k, d }: { n: string; k: string; d: number }) {
  return (
    <span className="stat rise" style={at(d)}>
      <b>
        <Odo text={n} d={d + 100} />
      </b>
      <i>{k}</i>
    </span>
  );
}

function Year({ story }: { story: Story }) {
  const mm = story.madeMonths!;
  const max = Math.max(1, ...mm.months.map((x) => x.count));
  const peak = mm.months.reduce((a, b) => (b.count > a.count ? b : a), mm.months[0]);
  const times = bestTimes(story.timeline);
  return (
    <div className="sl-body sl-year">
      <p className="k">
        <Line d={100}>Your {story.year}, month by month</Line>
      </p>
      <h2 className="h lg">
        <Line d={200}>
          You peaked in <span className="acc">{MONTHS[peak.month - 1]}.</span>
        </Line>
      </h2>
      <Bars months={mm.months} peak={peak.month} max={max} d={350} capped={mm.cappedMonths} />
      <div className="push" />
      {times ? (
        <>
          <div className="when">
            <div className="rise" style={at(1000)}>
              <i>Best day</i>
              <b>
                <Fit>{DAYS[times.day.day]}</Fit>
              </b>
            </div>
            <div className="rise" style={at(1120)}>
              <i>Best hour</i>
              <b className="ser">
                <Fit>{hourLabel(times.hour.hour)}</Fit>
              </b>
            </div>
          </div>
          <p className="k sm mt">
            <Line d={1250}>
              By average {times.metric} per post, in your time, across {plural(times.posts, 'post')}
            </Line>
          </p>
        </>
      ) : (
        <p className="k sm mt">
          <Line d={1000}>Post a few more and we can tell you your best day and hour.</Line>
        </p>
      )}
      {mm.cappedMonths.length > 0 && (
        <p className="k sm">
          <Line d={1300}>50+ means we stopped counting that month.</Line>
        </p>
      )}
      <Note story={story} k="year" d={1450} />
    </div>
  );
}

function Banger({ story }: { story: Story }) {
  const b = story.made!.best!;
  const views = b.metrics.views;
  return (
    <div className="sl-body sl-banger">
      <div className="rays" aria-hidden="true" />
      <p className="k center">
        <Line d={100}>Your biggest post of {story.year}</Line>
      </p>
      <p className="big center">
        <Odo text={short(views ?? b.metrics.likes)} d={250} />
      </p>
      <p className="h md ser center">
        <Line d={450}>{views !== null ? 'views. On one post.' : 'likes. On one post.'}</Line>
      </p>
      <div className="push" />
      <div className="trophy pop" style={at(650)}>
        <MiniPost
          post={b}
          clamp={7}
          foot={
            <>
              <span>{short(b.metrics.likes)} likes</span>
              <span>{short(b.metrics.reposts)} reposts</span>
              <span>{short(b.metrics.replies)} replies</span>
            </>
          }
        />
      </div>
      <div className="push" />
      <p className="k center">
        <Line d={1100}>{new Date(b.createdAt).toLocaleDateString('en', { month: 'long', day: 'numeric' })}. Frame it.</Line>
      </p>
      <Note story={story} k="banger" d={1350} />
    </div>
  );
}

function Versus({ story }: { story: Story }) {
  const m = story.made!;
  const ly = story.lastYear!;
  const rows: { k: string; then: number; now: number }[] = [{ k: 'Posts', then: ly.posts, now: m.posts }];
  if (m.postsWithViews > 0 && ly.views > 0) rows.push({ k: 'Views', then: ly.views, now: m.views });
  rows.push({ k: 'Likes', then: ly.likes, now: m.likes });
  const metric = (p: PostPreview | null) => (p ? (p.metrics.views !== null ? `${short(p.metrics.views)} views` : `${short(p.metrics.likes)} likes`) : null);
  const thenBest = metric(ly.best);
  const nowBest = metric(m.best);
  return (
    <div className="sl-body sl-versus">
      <Shape kind="ring" d={100} style={{ right: '-22cqw', top: '7cqh', width: '64cqw' }} />
      <p className="k">
        <Line d={100}>You against last year</Line>
      </p>
      <h2 className="h xl vs">
        <Line d={200}>{ly.year}</Line>
        <Line d={300}>
          <span className="ser">vs</span> <span className="acc">{story.year}</span>
        </Line>
      </h2>
      <div className="push" />
      <div className="vrows">
        {rows.map((r, i) => {
          const c = change(r.then, r.now);
          return (
            <div key={r.k} className="vrow rise" style={at(550 + i * 150)}>
              <i>{r.k}</i>
              <span className="then">{short(r.then)}</span>
              <b>
                <Odo text={short(r.now)} d={650 + i * 150} />
              </b>
              <em className={`chg pop ${c === null ? 'new' : c >= 0 ? 'up' : 'down'}`} style={at(850 + i * 150)}>
                {c === null ? 'new' : `${c >= 0 ? '▲' : '▼'} ${Math.abs(c)}%`}
              </em>
            </div>
          );
        })}
      </div>
      {thenBest && nowBest && (
        <p className="h sm mt">
          <Line d={1150}>
            Best post then: <b>{thenBest}</b>.
          </Line>
          <Line d={1250}>
            Best post now: <b className="acc">{nowBest}</b>.
          </Line>
        </p>
      )}
      <Note story={story} k="versus" d={1500} />
    </div>
  );
}

function Lanes({ story }: { story: Story }) {
  const lanes = story.lanes.slice(0, 5);
  return (
    <div className="sl-body sl-lanes">
      <p className="k">
        <Line d={100}>What you actually post about</Line>
      </p>
      <div className="push" />
      <ol className="lanes">
        {lanes.map((l, i) => (
          <li key={l.name} className={i % 2 ? 'ser' : ''}>
            <Line d={250 + i * 140}>
              <Fit>{l.name}</Fit>
            </Line>
            <span className="lane-n rise" style={at(450 + i * 140)}>
              {plural(l.postIds.length, 'post')}
            </span>
          </li>
        ))}
      </ol>
      <div className="push" />
      <Marquee text={lanes.map((l) => l.name).join(' ✦ ')} d={900} style={{ bottom: '8cqh', ['--r' as string]: '-3deg' }} />
      <Note story={story} k="lanes" d={1300} />
    </div>
  );
}

/** The portfolio we built from the year, playing inside a browser, so you see it is yours before you open it. */
function Site({ story, live }: { story: Story; live?: boolean }) {
  const [pub, setPub] = useState<'idle' | 'working' | 'live'>('idle');
  const [msg, setMsg] = useState<string | null>(null);
  const publish = async () => {
    setPub('working');
    setMsg(null);
    try {
      await post('/api/page', {});
      await post('/api/page/publish', { published: true });
      setPub('live');
    } catch (err) {
      setPub('idle');
      setMsg(plain(err));
    }
  };
  const m = story.made && story.made.posts > 0 ? story.made : null;
  const host = typeof window !== 'undefined' ? window.location.host : 'someday';
  const name = story.user.name ?? story.user.handle;
  return (
    <div className="sl-body sl-site">
      <p className="k">
        <Line d={100}>One more thing</Line>
      </p>
      <h2 className="h lg">
        <Line d={200}>We turned your year</Line>
        <Line d={320}>
          into <span className="ser acc">your page.</span>
        </Line>
      </h2>
      <div className="browser rise" style={at(550)}>
        <div className="bb">
          <i />
          <i />
          <i />
          <span>
            {host}/u/{story.user.handle}
          </span>
        </div>
        <div className="view">
          <div className="roll">
            <div className="pv-head">
              <Face src={story.user.avatar} name={name} />
              <div>
                <b>{name}</b>
                <span>@{story.user.handle}</span>
              </div>
            </div>
            {story.personas.length > 0 && (
              <div className="pv-chips">
                {story.personas.slice(0, 3).map((p) => (
                  <span key={p.name}>
                    {p.emoji} {p.name}
                  </span>
                ))}
              </div>
            )}
            {m && (
              <p className="pv-num">
                I posted <b>{full(m.posts)}</b> times in {story.year}
                {m.postsWithViews > 0 && (
                  <>
                    {' '}to <b className="acc-t">{short(m.views)}</b> views
                  </>
                )}
                .
              </p>
            )}
            {m && m.bangers.length > 0 && <p className="pv-k">Best posts</p>}
            {(m?.bangers ?? []).slice(0, 3).map((p) => (
              <MiniPost key={p.id} post={p} clamp={3} foot={<span>{p.metrics.views !== null ? `${short(p.metrics.views)} views · ` : ''}{short(p.metrics.likes)} likes</span>} />
            ))}
            {story.lanes.length > 0 && (
              <div className="pv-chips">
                {story.lanes.map((l) => (
                  <span key={l.name}>{l.name}</span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
      {pub === 'live' ? (
        <div className="acts">
          <Link to={`/u/${story.user.handle}`} className="act main">
            Open my live page <span>→</span>
          </Link>
          <a className="act" href="/api/auth/netlify/start">
            Put it on my own Netlify site <span>→</span>
          </a>
          <p className="k sm center">
            {host}/u/{story.user.handle} is live. Anyone with the link can see it.
          </p>
        </div>
      ) : (
        <>
          <div className="acts">
            {live ? (
              <button className="act main rise" style={at(900)} onClick={publish} disabled={pub === 'working'}>
                {pub === 'working' ? 'Publishing…' : 'Publish my page'} <span>→</span>
              </button>
            ) : (
              <Link to={`/u/${story.user.handle}`} className="act main rise" style={at(900)}>
                See the page <span>→</span>
              </Link>
            )}
          </div>
          <p className="k sm center">
            <Line d={1050}>{msg ?? 'Free. One tap makes it public. Then put it on your own Netlify site if you like.'}</Line>
          </p>
        </>
      )}
    </div>
  );
}

function Share({ story, onSaveCard, onReplay, note, live }: SlideCtx) {
  const bits = [
    plural(story.saves.read, 'save'),
    story.personas.length ? plural(story.personas.length, 'persona') : null,
    story.made ? plural(story.made.posts, 'post') : null,
  ].filter(Boolean);
  return (
    <div className="sl-body sl-share">
      <Shape kind="burst" d={100} style={{ right: '-20cqw', top: '7cqh', width: '64cqw' }} />
      <p className="k">
        <Line d={100}>That was your {story.year}, @{story.user.handle}</Line>
      </p>
      <h2 className="h xxl">
        <Line d={200}>Now</Line>
        <Line d={300}>
          <span className="ser acc">send</span>
        </Line>
        <Line d={400}>your page.</Line>
      </h2>
      <p className="emojis rise" style={at(550)}>
        {story.personas.map((p) => (
          <span key={p.name} title={p.name}>
            {p.emoji}
          </span>
        ))}
        <span className="k">{bits.join(' · ')}</span>
      </p>
      <div className="push" />
      <div className="acts">
        {live === false ? (
          <>
            <a href="/api/auth/x/start" className="act main rise" style={at(650)}>
              Make yours <span>→</span>
            </a>
            <Link to={`/u/${story.user.handle}`} className="act rise" style={at(730)}>
              Open @{story.user.handle}'s page <span>→</span>
            </Link>
          </>
        ) : (
          <>
            <Link to={`/u/${story.user.handle}`} className="act main rise" style={at(650)}>
              Open your page <span>→</span>
            </Link>
            <Link to="/clear" className="act rise" style={at(730)}>
              Clear your pile <span>→</span>
            </Link>
          </>
        )}
        {live !== false && <div className="act-row rise" style={at(810)}>
          <button className="act sm" onClick={onSaveCard}>
            Save the card
          </button>
          <a className="act sm" href={xShareHref(story)} target="_blank" rel="noopener noreferrer">
            Share on X
          </a>
          <button className="act sm" onClick={onReplay}>
            Again
          </button>
        </div>}
      </div>
      {note && <p className="k sm mt">{note}</p>}
    </div>
  );
}

export function shareText(story: Story): string {
  return `My bookmarks know who I wanted to become in ${story.year}.`;
}

function xShareHref(story: Story): string {
  const u = new URL('https://x.com/intent/tweet');
  u.searchParams.set('text', shareText(story));
  u.searchParams.set('url', window.location.origin);
  return u.toString();
}
