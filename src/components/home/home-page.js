import Link from 'next/link';
import { Brand, Icon } from '../ui/icon';
import { LinkButton } from '../ui/page-parts';
import { PublicHeader } from '../ui/public-header';
import { HeroJobLink } from './hero-job-link';
import { ArcPhotos } from './arc-photos';
import { ScrollReveal } from './scroll-reveal';
import { BackToTop, InstallCommands, RotatingWord } from './footer-parts';
import { Faq } from './faq';
import './home-hero.css';

// How to use (D89): four hanging tags from a resume to a ready application.
const useSteps=[
  { icon:'home-steps-imgIconUpload', title:'Upload your resume', text:'Your AI reads it into a profile. You check every field before it is saved.', extra:<span className="tag-chip"><b>PDF</b>resume.pdf · read</span> },
  { icon:'home-steps-imgIconLink', title:'Add a job', text:'Paste a job link or the description. ObairGo pulls out the role, company and keywords.', extra:<span className="tag-chip tag-link">careers.company.com/job/…</span> },
  { icon:'home-features-imgIconTarget', title:'See your match', text:'Your match %, the keywords you have and the ones you miss, most important first.', extra:<span className="tag-meter"><span><i style={{width:'78%'}}/></span><b>78%</b></span> },
  { icon:'home-steps-imgIconSend', title:'Apply with tailored files', text:'An ATS resume, cover letter and email, written only from your real experience.', extra:<span className="tag-files"><i>Resume</i><i>Letter</i><i>Email</i></span> },
];

const aiCards=[
  { pill:'No API key', title:'Claude Desktop', text:'Use the Claude plan you already have to read, match and draft.' },
  { pill:'Your API key', title:'GPT or Claude', text:'Run AI actions inside ObairGo with OpenAI or Anthropic.' },
  { pill:'Find roles', title:'Job connectors', text:'Search job boards through Claude and save only the roles you choose.' },
];
const questions=[
  ['Do I need an API key?','No. Connect Claude Desktop with the MCP connector and Claude does the AI work. Add an OpenAI or Anthropic key if you want ObairGo’s own buttons to do it.'],
  ['What does it cost?','ObairGo is free and open source. With an API key you pay OpenAI or Anthropic for what you use, and ObairGo shows the cost before each step. With Claude Desktop it counts toward your Claude plan.'],
  ['Does it work with ChatGPT?','With an OpenAI API key, yes: ObairGo uses GPT models. A connector for the ChatGPT app comes later.'],
  ['Where is my data?','In MongoDB on your computer. There is no ObairGo account or cloud. Your resume and job posts go only to the AI you chose.'],
  ['Will it make things up?','No. It writes from the facts in your profile. A missing keyword is used only after you confirm you really have it.'],
  ['Does a high match mean I’ll get the job?','No. The match shows how well your resume covers the job’s keywords, experience and degree. It is a guide, not a hiring promise.'],
];
function SectionHeading({ overline, title, children }) {
  return <header className="home-section-heading"><span className="overline">{overline}</span><h2>{title}</h2>{children && <p>{children}</p>}</header>;
}
function WhatIsObairGo() {
  return <section id="what-it-is" className="home-section home-journey" aria-labelledby="journey-title">
    <div className="journey-visual reveal"><img src="/home/how-it-works-jobseeker.webp" alt="Job seeker thinking through her next application with a clipboard" width="1122" height="1402" loading="lazy"/><span className="journey-visual-note">Your next move, made clearer <span aria-hidden="true">↗</span></span></div>
    <div className="journey-content" id="how-it-works"><span className="arc-pill reveal">How it works</span><h2 id="journey-title" className="reveal">An AI job portal that works for <em>the job seeker</em></h2><p className="journey-lead reveal">Let us show you how ObairGo gets you job-ready. Connect your AI once, then move from a job link to files made for that role.</p>
      <ol className="journey-steps">{useSteps.map((step,i)=><li key={step.title} className="reveal" style={{'--d':`${i*95}ms`}}><span className="journey-step-icon"><Icon name={step.icon} size={20} themed={false}/></span><div><small>0{i+1}</small><h3>{step.title}</h3><p>{step.text}</p></div></li>)}</ol>
    </div>
  </section>;
}
const capabilities = [
  { kind:'resume', number:'01', icon:'file', title:'A resume built from you', text:'Turn your checked profile into a clear starting resume.', tag:'Your real experience', href:'/profile' },
  { kind:'match', number:'02', icon:'chart', title:'A match you can explain', text:'See how your profile covers a role and which keywords need attention.', tag:'Example match: 78%', href:'/jobs' },
  { kind:'ats', number:'03', icon:'check', title:'An ATS-friendly version', text:'Tailor the resume to the job without adding skills you do not have.', tag:'PDF + DOCX', href:'/applications' },
  { kind:'letter', number:'04', icon:'pen', title:'A tailored cover letter', text:'Connect your actual work to the position in a focused letter.', tag:'Role-specific draft', href:'/applications' },
  { kind:'email', number:'05', icon:'mail', title:'A recruiter email draft', text:'Get a short, personal message ready to review and send.', tag:'Ready to review', href:'/applications' },
  { kind:'track', number:'06', icon:'case', title:'One place to keep track', text:'Keep the job, match, files and application stage together.', tag:'One workspace', href:'/jobs' },
];
function ExploreRoles() {
  return <section className="home-section home-roles home-capabilities" aria-labelledby="roles-title">
    <header className="roles-heading reveal"><span className="arc-pill">Made for the applicant</span><h2 id="roles-title">What ObairGo does <em>for you</em></h2><p>Six useful parts of one job search, from your first resume to the application you send. Each draft stays yours to review.</p><Link href="/onboarding">Start your workspace <span aria-hidden="true">↗</span></Link></header>
    <div className="cap-grid">{capabilities.map((item,i)=><Link href={item.href} key={item.kind} className={`cap-card cap-card-${item.kind} reveal`} style={{'--d':`${i*70}ms`}}><div className="cap-card-top"><span>{item.number} / 06</span><LineIcon name={item.icon} size={19}/></div><div className="cap-photo"><img src={`/home/generated/cap-${item.kind}.webp`} alt="" width="1536" height="1024" loading="lazy"/></div><div className="cap-card-copy"><small>{item.tag}</small><h3>{item.title}</h3><p>{item.text}</p><span className="cap-card-arrow" aria-hidden="true">↗</span></div></Link>)}</div>
    <p className="roles-note">The 78% match is an illustration of resume fit, not a prediction of hiring.</p>
  </section>;
}
function AiWays() {
  return <section id="connect-ai" className="home-section ai-showcase" aria-labelledby="ai-showcase-title">
    <div className="ai-showcase-frame reveal"><img src="/home/generated/ai-banner.webp" alt="" width="1680" height="940" loading="lazy"/><div className="ai-showcase-copy"><span>Connect your AI</span><h2 id="ai-showcase-title">Bring the AI you <em>already use.</em></h2><p>Read your resume, understand each job and prepare honest application files with the tools you trust.</p><Link href="/connectors">Explore connectors <span aria-hidden="true">↗</span></Link></div></div>
    <div className="ai-showcase-cards">{aiCards.map((card,i)=><article key={card.title} className="ai-choice-card reveal" style={{'--d':`${i*110}ms`}}><span className="ai-choice-number">0{i+1}</span><small>{card.pill}</small><h3>{card.title}</h3><p>{card.text}</p></article>)}</div>
    <p className="ai-showcase-note">Your profile, saved jobs and files stay in your local workspace. You choose what to send to your AI.</p>
  </section>;
}
function Questions() {
  return <section id="questions" className="home-section home-questions-v2">
    <header className="faq-heading reveal"><span className="faq-ghost" aria-hidden="true">Questions</span><h2>Before you start</h2><p>The questions people ask first. Pick one to see the answer.</p></header>
    <Faq questions={questions}/>
  </section>;
}

export function MatchIllustration({ large = false }) {
  return <div className={`match-illustration ${large?'large':''}`} aria-label="Sample match: 78 percent">{(large?['home-features-imgTrack','home-features-imgValue']:['jobs-overview-imgTrack','jobs-overview-imgAfterTailoring','jobs-overview-imgNow']).map(name=><img key={name} src={`/figma/${name}.svg`} alt=""/>)}<strong>78%</strong><small>match</small></div>;
}

const facts=[['3','files for every job','ATS resume, cover letter and email'],['0','API keys needed','with the Claude Desktop connector'],['100%','on your computer','profile, jobs and files in MongoDB'],['Free','and open source','Apache-2.0, yours to change']];
// Reference 2 in D88: photos on an arc, a short promise and four true facts (no user counts: ObairGo has none yet).
function PeopleArc() {
  return <section className="people-arc" aria-labelledby="people-arc-title">
    <ArcPhotos/>
    <div className="arc-copy reveal">
      <span className="arc-pill"><Icon name="hero-eyebrow-imgIconSparkles" size={14} themed={false}/>About ObairGo</span>
      <h2 id="people-arc-title">Helping job seekers apply with clarity and confidence</h2>
      <p>Every job gets its own match, honest keywords and files written from your real experience, so you know where you stand before you apply.</p>
      <a href="#what-it-is" className="arc-more">Learn more about ObairGo <span aria-hidden="true"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg></span></a>
    </div>
    <dl className="arc-facts">{facts.map(([value,label,detail])=><div key={label}><dt>{label}</dt><dd><strong>{value}</strong><small>{detail}</small></dd></div>)}</dl>
  </section>;
}

const jobBoards=['LinkedIn','Indeed','Naukri','Google Jobs','Apna'];
const storySteps=[
  { n:'01', label:'Find the role', text:'A link from a job board becomes a saved role.', href:'/jobs' },
  { n:'02', label:'Read the fit', text:'See the match and the skills worth checking.', href:'/jobs' },
  { n:'03', label:'Make it yours', text:'Review a resume, cover letter and email for that job.', href:'/applications' },
  { n:'04', label:'Keep moving', text:'Find the files and your next step in one place.', href:'/jobs' },
];
function Features() {
  return <section id="features" className="home-section home-features-v3">
    <div className="job-story">
      <header className="job-story-heading reveal"><span className="arc-pill">One role, one clear path</span><h2>Everything for one job, <em>in one place.</em></h2><p>You spot a role you like. ObairGo keeps the job, its fit, the files you create and your next action connected, so the story does not get lost across tabs.</p><Link href="/jobs">Explore your workspace <span aria-hidden="true">↗</span></Link></header>
      <div className="job-story-workspace reveal" aria-label="Illustration of an example job workspace"><img className="story-photo" src="/home/generated/story-photo.webp" alt="" width="1536" height="1024" loading="lazy"/><div className="story-window-head"><span className="story-window-dots" aria-hidden="true"><i/><i/><i/></span><span>Example job workspace</span><span>OB / 01</span></div><div className="story-window-body"><div className="story-role"><span>SAVED ROLE · EXAMPLE</span><h3>Frontend Developer</h3><p>One place for every decision about this job.</p></div><div className="story-analytics"><div className="story-score"><strong>78<small>%</small></strong><span>example match</span></div><div className="story-keywords"><span><b>React</b><i>Matched</i></span><span><b>TypeScript</b><i>Matched</i></span><span><b>GraphQL</b><i>Check experience</i></span></div></div><div className="story-files"><span>APPLICATION KIT</span><div><b>ATS resume</b><b>Cover letter</b><b>Email draft</b></div></div></div></div>
      <div className="job-story-steps">{storySteps.map((step,i)=><Link href={step.href} key={step.n} className="story-step reveal" style={{'--d':`${i*85}ms`}}><span>{step.n}</span><div><h3>{step.label}</h3><p>{step.text}</p></div><b aria-hidden="true">↗</b></Link>)}</div>
    </div>
    <div className="board-band"><small>Find jobs on the boards you already use, with Apify’s connector in Claude</small><ul>{jobBoards.map(name=><li key={name}>{name}</li>)}</ul></div>
    <Confidence/>
  </section>;
}

// Footer (D95): deep-green call to action and links, after the owner's "Let's Talk" reference.
const footerLinks=[
  ['Product',[['What it is','#what-it-is'],['How it works','#how-it-works'],['Features','#features'],['Connect your AI','#connect-ai'],['Questions','#questions']]],
  ['Project',[['Open source','#open-source'],['Setup instructions','#install'],['Get started','/onboarding'],['Themes','/appearance']]],
  ['Workspace',[['Dashboard','/dashboard'],['Jobs','/jobs'],['Applications','/applications'],['Your profile','/profile']]],
];
function HomeFooter() {
  return <footer className="home-footer" id="open-source">
    <span className="footer-glow" aria-hidden="true"/>
    <div className="footer-cta reveal">
      <span className="footer-pill"><span className="live-dot" aria-hidden="true"/>Free and open source · Apache-2.0</span>
      <h2><span className="sr-only">Ready for your next interview? Let’s get you started.</span><span aria-hidden="true">Ready for your next <RotatingWord words={['interview','offer','application','career move']}/>?</span> <em aria-hidden="true">Let’s get you started.</em></h2>
      <p>Run ObairGo on your own computer, connect the AI you already use and turn every job link into a tailored application.</p>
      <div className="footer-actions">
        <Link href="/onboarding" className="footer-start">Start your workspace <span aria-hidden="true"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg></span></Link>
      </div>
      <div className="footer-setup"><div><span className="footer-setup-label">GET RUNNING</span><h3>Three commands, then you are in.</h3><p>Install from the project folder after starting MongoDB. Open the local page when the server is ready.</p><small>Requires Node.js 22+ and local MongoDB.</small></div><InstallCommands commands={['npm install','npm run assets:download','npm run dev']}/></div>
      <small className="footer-needs">Then open <a href="http://127.0.0.1:3000/">127.0.0.1:3000</a> in your browser.</small>
    </div>
    <div className="footer-main">
      <div className="footer-brand"><Brand/><p>Your resume, matched to every job.<br/>Work local. Keep control.</p></div>
      {footerLinks.map(([title,links])=><nav key={title} aria-label={title}><strong>{title}</strong>{links.map(([label,href])=>href.startsWith('#')?<a key={label} href={href}>{label}</a>:<Link key={label} href={href}>{label}</Link>)}</nav>)}
    </div>
    <div className="footer-bottom"><p>© 2026 ObairGo · Open-source AI job portal for job seekers</p><BackToTop/></div>
  </footer>;
}

// Small line icons for the hero call bar and the job categories (D98).
const line={
  file:'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 13h6M9 17h4',
  link:'M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7',
  spark:'M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z',
  download:'M12 4v11M7 10l5 5 5-5M5 20h14',
  mail:'M4 6h16v12H4zM4 7l8 6 8-6',
  code:'M8 8l-4 4 4 4M16 8l4 4-4 4M14 5l-4 14',
  pen:'M4 20l4-1 11-11-3-3L5 16zM14 6l3 3',
  case:'M4 8h16v11H4zM9 8V5h6v3M4 13h16',
  megaphone:'M4 10v4h3l7 4V6L7 10zM18 9a4 4 0 0 1 0 6',
  chart:'M5 20V10M12 20V4M19 20v-7',
  heart:'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z',
  check:'M5 12l5 5 9-10',
};
function LineIcon({ name, size = 20 }) {
  return <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={line[name]}/></svg>;
}

function HomeHero() {
  return <section className="hero-v2">
    <div className="hero-v2-inner"><div className="hero-v2-copy">
      <span className="arc-pill"><span className="live-dot" aria-hidden="true"/>For job seekers</span>
      <h1><span>Get hired faster</span><em>and smarter.</em></h1>
      <p>Save a job link, understand your match and prepare an application grounded in your real experience.</p>
      <HeroJobLink/>
      <p className="hero-v2-links"><Link href="/onboarding">Start your workspace ↗</Link><span aria-hidden="true">·</span><a href="#how-it-works">See how it works ↓</a></p>
      <div className="hero-board-source"><span>Paste job links from</span><div><span className="hero-board-linkedin"><b>in</b> LinkedIn</span><span className="hero-board-indeed">Indeed</span><span className="hero-board-naukri">naukri</span><span className="hero-board-google"><b>G</b> Google Jobs</span></div></div>
    </div>
    <div className="hero-stage"><div className="hero-portrait"><img src="/home/hero-jobseeker-cutout.webp" alt="Job seeker smiling while looking at her phone" width="1112" height="1408" fetchPriority="high"/></div><span className="hero-orbit-icon hero-orbit-icon-a" aria-hidden="true"><LineIcon name="case" size={20}/></span><span className="hero-orbit-icon hero-orbit-icon-b" aria-hidden="true"><LineIcon name="spark" size={20}/></span><div className="hero-mini hero-mini-match"><span>EXAMPLE MATCH</span><strong>78% <small>Frontend Developer</small></strong><p><b>✓</b> React <b>✓</b> TypeScript</p></div><div className="hero-mini hero-mini-files"><span>READY TO REVIEW</span><strong>3 tailored files</strong><p>Resume · Letter · Email</p></div></div></div>
    <div className="hero-proof"><span>One checked profile</span><i aria-hidden="true">·</i><span>Any job link</span><i aria-hidden="true">·</i><span>Three files for each role</span></div>
  </section>;
}

// Apply with confidence (D98): photo card + copy + stats, job categories and a "smarter way" checklist,
// after the owner's "Empowering minds" reference.
const confidenceStats=[['4','steps from link to files'],['2','formats, PDF and DOCX'],['100%','free and open source']];
const jobKinds=[
  ['code','Development','React · Node · SQL'],
  ['pen','Design','Figma · UX · Branding'],
  ['case','Business','Sales · Ops · Finance'],
  ['megaphone','Marketing','SEO · Content · Ads'],
  ['chart','Data','Python · Excel · BI'],
  ['heart','Healthcare','Nursing · Care · Admin'],
];
const smarter=['Your match % before you apply','Missing keywords, most important first','Files written from your real experience','Claude, GPT or an Anthropic key: your choice'];
function Confidence() {
  return <div className="mind">
    <div className="mind-banner reveal"><img src="/home/generated/confidence-banner.webp" alt="" width="1680" height="940" loading="lazy"/><div className="mind-banner-content"><span className="mind-kicker">Why ObairGo</span><h2>Apply with <em>confidence</em>, wherever the job is</h2><p>Check every role against your profile. See what is missing, then prepare files written from your real experience.</p><Link href="/onboarding">Start your workspace <span aria-hidden="true">↗</span></Link></div><dl className="mind-banner-stats">{confidenceStats.map(([value,label])=><div key={label}><dd>{value}</dd><dt>{label}</dt></div>)}</dl></div>
    <div className="mind-panel reveal">
      <div className="mind-panel-head"><h3>Works for every kind of job</h3><Link href="/onboarding">Add your first job <span aria-hidden="true">→</span></Link></div>
      <ul className="mind-kinds">{jobKinds.map(([icon,title,text],i)=><li key={title} className="reveal" style={{'--d':`${i*70}ms`}}><span className={`mind-kind-icon mind-kind-${i+1}`}><LineIcon name={icon} size={22}/></span><strong>{title}</strong><small>{text}</small></li>)}</ul>
    </div>
    <div className="mind-smart reveal">
      <div className="mind-smart-copy">
        <h3>Apply in a <em>smarter</em> way</h3>
        <ul>{smarter.map(item=><li key={item}><span aria-hidden="true"><LineIcon name="check" size={14}/></span>{item}</li>)}</ul>
        <LinkButton href="/onboarding" variant="primary">Start your workspace</LinkButton>
      </div>
      <div className="mind-laptop" aria-hidden="true">
        <img className="mind-laptop-photo" src="/home/generated/smart-laptop.webp" alt="" width="1536" height="1024" loading="lazy"/>
        <span className="mind-photo-match"><strong>78%</strong><small>Example match</small></span>
      </div>
    </div>
  </div>;
}

export default function HomePage() {
  return <main id="main-content" className="public-home">
    <PublicHeader/>
    <ScrollReveal/>
    <HomeHero/>
    <PeopleArc/>
    <WhatIsObairGo/>
    <ExploreRoles/>
    <Features/>
    <AiWays/>
    <Questions/>
    <HomeFooter/>
  </main>;
}
