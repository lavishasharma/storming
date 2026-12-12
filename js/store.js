/* storming: data cache and platform rules.
   S.db holds what this browser can see. In demo mode it is the sample data in localStorage;
   in live mode cloud.js fills it from the database. Every change goes through S.act, which
   runs the demo version (data.js) or the live one (cloud.js). The database enforces the
   same rules on its own, so these checks only decide what to show. */
{
const S = window.S = {};
const DAY = 864e5, HR = 36e5;

S.DOMAINS = [
  {id:'music', name:'Music', h:330}, {id:'fashion', name:'Fashion', h:14},
  {id:'movies', name:'Movies', h:262}, {id:'shows', name:'Shows', h:292},
  {id:'plays', name:'Plays', h:38}, {id:'script', name:'Script writing', h:198},
  {id:'software', name:'Software', h:224}, {id:'art', name:'Art', h:352},
  {id:'research', name:'Research', h:176}, {id:'social', name:'Social work', h:146},
  {id:'business', name:'Business', h:96}, {id:'law', name:'Law', h:26}
];
S.dom = id => S.DOMAINS.find(d => d.id === id) || {id, name:id, h:220};

S.FIN_TYPES = ['Production house','Agency','NGO','Startup / company','Law firm','Music label','VC fund'];

S.SOCIALS = [
  {id:'discord', name:'Discord', ph:'username'}, {id:'bluesky', name:'Bluesky', ph:'name.bsky.social'},
  {id:'linkedin', name:'LinkedIn', ph:'in/your-name'}, {id:'youtube', name:'YouTube', ph:'@channel'},
  {id:'spotify', name:'Spotify', ph:'artist name'}, {id:'github', name:'GitHub', ph:'username'},
  {id:'instagram', name:'Instagram', ph:'@handle'}, {id:'behance', name:'Behance', ph:'username'}
];

S.TOOLS = [
  {id:'github', name:'GitHub repository', ph:'https://github.com/org/repo'},
  {id:'gitlab', name:'GitLab project', ph:'https://gitlab.com/org/repo'},
  {id:'figma', name:'Figma file', ph:'https://figma.com/file/…'},
  {id:'gdrive', name:'Google Drive folder', ph:'https://drive.google.com/…'},
  {id:'notion', name:'Notion workspace', ph:'https://notion.so/…'},
  {id:'discord', name:'Discord server', ph:'https://discord.gg/…'},
  {id:'youtube', name:'YouTube playlist', ph:'https://youtube.com/playlist?list=…'},
  {id:'spotify', name:'Spotify release', ph:'https://open.spotify.com/…'},
  {id:'overleaf', name:'Overleaf paper', ph:'https://overleaf.com/project/…'},
  {id:'other', name:'Other link', ph:'https://…'}
];

S.LICENSES = {
  standard: {name:'Storming Standard', short:'All rights reserved',
    desc:'You keep every right. Others can read and discuss the idea, and can only build on it through a contribution you accept.',
    reuse:'No', commercial:'No', adapt:'Only via accepted contribution', credit:'Required', best:'Scripts, songs, products you plan to sell'},
  'cc-by': {name:'CC BY 4.0', short:'Reuse with credit',
    desc:'Anyone may share and adapt the idea, even commercially, as long as they credit you.',
    reuse:'Yes', commercial:'Yes', adapt:'Yes', credit:'Required', best:'Research, templates, public-good tools'},
  'cc-by-nc': {name:'CC BY-NC 4.0', short:'Non-commercial reuse',
    desc:'Anyone may share and adapt the idea with credit, but not for money.',
    reuse:'Yes', commercial:'No', adapt:'Yes', credit:'Required', best:'Community and social projects'},
  'cc-by-nd': {name:'CC BY-ND 4.0', short:'Share unchanged',
    desc:'Anyone may share the idea as it is, with credit. No adaptations.',
    reuse:'Yes, unchanged', commercial:'Yes', adapt:'No', credit:'Required', best:'Manifestos, finished writing'},
  open: {name:'Open collaboration', short:'Built together',
    desc:'Anyone can contribute. The result belongs to the team that ships it, split as the project records.',
    reuse:'Inside the project', commercial:'By team agreement', adapt:'Yes', credit:'Required', best:'Hackathons, open source, jams'}
};

S.OWNERSHIP = {
  credit: {name:'Creator owns, contributors credited', short:'Credit'},
  split: {name:'Co-owned by an agreed split', short:'Split'},
  revshare: {name:'Creator owns, contributors share revenue', short:'Revenue share'},
  open: {name:'Shared equally under the idea’s license', short:'Equal'}
};

S.VIS = {
  public: {name:'Public', icon:'globe', desc:'Anyone on storming'},
  network: {name:'My network', icon:'users', desc:'People you have connected with'},
  circle: {name:'Selected collaborators', icon:'circle', desc:'Only the people you pick'},
  private: {name:'Only me', icon:'lock', desc:'A private draft. Still timestamped.'}
};

S.MODES = {remote:'Remote', 'in-person':'In person', hybrid:'Hybrid'};
S.REPORT_REASONS = {theft:'Copied my idea', feedback:'Bad conduct in a collaboration', harassment:'Harassment', minor:'Unsafe for a supervised member', spam:'Spam or scam'};
S.INTEREST_KINDS = ['Grant','Investment','Production deal','Development deal','Label deal','Brand partnership','Sponsorship','Pro bono legal'];

/* ---------- hashing and semantics ---------- */
const cyrb = (str, seed = 0) => {
  let h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed;
  for (let i = 0; i < str.length; i++) { const c = str.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0');
};
S.hash = cyrb;
S.fingerprint = (i, at) => cyrb(`${i.title}|${i.summary}|${i.body}|${at}`) + cyrb(`${i.body}|${at}`, 7);

const STOP = new Set(('a an and are as at be been but by can could did do does for from had has have he her his how i if in into is it its just like more most my no not of on one or our out over she so some than that the their them then there these they this those to too up us very was were what when where which who will with would you your about also any after before each make made new only other such through want while between being both because own same should get gets every few here within without across around want need needs would could them they\'re i\'m i\'ve i\'d don\'t can\'t won\'t it\'s that\'s who\'s let\'s yes our ours much many lot lots thing things way ways help love able sure two three four five six first last next month months week weeks year years day days time someone something').split(' '));
S.norm = w => { w = w.toLowerCase().replace(/'s$/, ''); if (w.length > 5) w = w.replace(/(ings|ing|ies|ied|ers|ed|es|s)$/, m => (m === 'ies' || m === 'ied') ? 'y' : ''); return w; };
S.terms = (text, n = 10) => {
  const c = {};
  (String(text).toLowerCase().match(/[a-z][a-z'-]{2,}/g) || []).forEach(w => {
    if (STOP.has(w) || w.length < 4) return;
    w = S.norm(w); c[w] = (c[w] || 0) + 1;
  });
  return Object.entries(c).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, n).map(e => e[0]);
};
S.ideaTerms = i => new Set([...S.terms(`${i.title} ${i.title} ${i.summary} ${i.body}`, 24), ...(i.tags || []).flatMap(t => t.split(/\s+/)).map(S.norm)]);
S.similarity = (a, b) => { const A = S.ideaTerms(a), B = S.ideaTerms(b); let n = 0; A.forEach(x => B.has(x) && n++); return n / ((A.size + B.size - n) || 1); };
S.MATCH = .22; S.STRONG = .3;

/* ---------- seed ---------- */
function seed() {
  const T = Date.now(), ago = (d, h = 0) => T - d * DAY - h * HR;
  const inDays = d => new Date(T + d * DAY).toISOString().slice(0, 10);
  /* a birth date y years (and d days) before today, so the sample teenager stays 15 */
  const born = (y, d = 0) => { const x = new Date(T - d * DAY); x.setFullYear(x.getFullYear() - y); return x.toISOString().slice(0, 10); };
  const U = (o) => Object.assign({connections:{}, network:[], status:'active', calls:[], skills:[], domains:[], warnings:0, joinedAt:ago(200)}, o);
  const users = [
    U({id:'u1', name:'Maya Okafor', handle:'mayawrites', role:'creator', dob:'1994-06-02', location:'Lagos', domains:['script','movies','plays'], skills:['screenwriting','story structure','dialogue'], bio:'Screenwriter and playwright. Two shorts on the festival circuit, first feature in development.', connections:{bluesky:'mayawrites.bsky.social', linkedin:'in/maya-okafor', youtube:'@mayaokafor'}, network:['u2','u3','u6','u14','u4']}),
    U({id:'u2', name:'Arjun Rao', handle:'arjun.dev', role:'creator', dob:'1991-11-20', location:'Bengaluru', domains:['software','social','research'], skills:['react','node','postgres','arduino','midi','ux design'], bio:'Full-stack developer. I build boring, reliable software for clinics and community groups.', connections:{github:'arjunrao', discord:'arjun_dev', linkedin:'in/arjunrao'}, network:['u1','u4','u7','u3']}),
    U({id:'u3', name:'Lena Fischer', handle:'lenafm', role:'creator', dob:'1997-02-08', location:'Berlin', domains:['music','movies','shows'], skills:['composing','mixing','sound design','field recording'], bio:'Composer and producer. Scores for film and theatre, field recordings everywhere.', connections:{spotify:'Lena Fischer', youtube:'@lenafischer', bluesky:'lenafm.bsky.social'}, network:['u1','u2','u8']}),
    U({id:'u4', name:'Priya Nair', handle:'priya.law', role:'creator', dob:'1988-09-30', location:'London', domains:['law','research','business'], skills:['contract law','IP law','privacy law','policy'], bio:'IP lawyer and legal-tech researcher. I want creators to understand what they sign.', connections:{linkedin:'in/priyanair'}, network:['u2','u1']}),
    U({id:'u5', name:'Sam Rivera', handle:'samdraws', role:'creator', dob:born(15, 100), guardianId:'u10', location:'Austin', domains:['art','fashion'], skills:['illustration','textile design','procreate','ux design'], bio:'I draw every day and I’m learning to sew. Supervised account.', connections:{}, network:[]}),
    U({id:'u6', name:'Northlight Pictures', handle:'northlight', role:'financer', finType:'Production house', location:'Lagos and London', domains:['movies','shows','script'], bio:'Independent production house financing first features and limited series from new writers.', network:['u1'],
      calls:[{id:'k1', title:'Short films under 20 minutes', budget:'Up to $50,000 each', deadline:inDays(40), domains:['movies','script'], detail:'First-time directors welcome. We finance six shorts a year and take a first-look option on the feature.'}]}),
    U({id:'u7', name:'Brightpath Foundation', handle:'brightpath', role:'financer', finType:'NGO', location:'Nairobi', domains:['social','research','software'], bio:'We fund open tools for clinics, care workers and outreach teams.', network:['u2'],
      calls:[{id:'k2', title:'Technology for community health', budget:'Grants of $5,000–$25,000', deadline:inDays(60), domains:['software','social','research'], detail:'Open-source only. Pilots with a named clinic or community partner get priority.'}]}),
    U({id:'u8', name:'Tidewater Records', handle:'tidewater', role:'financer', finType:'Music label', location:'Bristol', domains:['music'], bio:'Independent label for scores, ambient and experimental releases.', network:['u3'],
      calls:[{id:'k3', title:'Debut EP development', budget:'Advance plus recording costs', deadline:inDays(30), domains:['music'], detail:'Artists and producers with fewer than two releases. We pair you with a mentor producer.'}]}),
    U({id:'u9', name:'Kai Mercer', handle:'kaimercer', role:'creator', dob:'1999-04-11', location:'Leeds', domains:['movies','script'], skills:['screenwriting'], bio:'', status:'banned', banReason:'Confirmed idea theft: reposted “The Lighthouse Keeper’s Daughter” as his own work.', bannedAt:ago(18)}),
    U({id:'u10', name:'Dana Rivera', handle:'danarivera', role:'guardian', dob:'1979-08-21', email:'dana@example.com', location:'Austin', bio:'Parent and guardian of Sam.', network:['u5']}),
    U({id:'u11', name:'Storming Trust & Safety', handle:'safety', role:'moderator', bio:'We review reports, supervised members’ posts and low-feedback accounts.'}),
    U({id:'u12', name:'Jordan Blake', handle:'jblake', role:'creator', dob:'1996-01-17', location:'Austin', domains:['software','business'], skills:['sales','react'], bio:'Founder. Always shipping.', connections:{linkedin:'in/jordanblake'}}),
    U({id:'u13', name:'Elena Voss', handle:'elenavoss', role:'creator', dob:'1990-05-05', location:'Hamburg', domains:['fashion','art','plays'], skills:['pattern cutting','sewing','costume design','event planning'], bio:'Costume designer for theatre. Teaches upcycling workshops on weekends.', connections:{instagram:'@elenavoss.studio'}}),
    U({id:'u14', name:'Tomás Herrera', handle:'tomas.h', role:'creator', dob:'1985-12-02', location:'Valencia', domains:['plays','social','movies'], skills:['directing','producing','playwriting','spanish','social work'], bio:'Theatre director and line producer. Community theatre with people the stage usually ignores.', connections:{linkedin:'in/tomasherrera'}, network:['u1','u7']}),
    U({id:'u15', name:'Forge Ventures', handle:'forgevc', role:'financer', finType:'VC fund', location:'Berlin', domains:['software','business'], bio:'Pre-seed fund for tools that help people make things together.',
      calls:[{id:'k4', title:'Pre-seed for collaboration tools', budget:'$100,000–$500,000', deadline:inDays(75), domains:['software','business'], detail:'Two or more founders who met through a real collaboration.'}]}),
    U({id:'u16', name:'Halden & Cole', handle:'haldencole', role:'financer', finType:'Law firm', location:'London', domains:['law','music','movies','business'], bio:'Entertainment and IP firm. Our pro bono desk reviews collaboration agreements for free.',
      calls:[{id:'k5', title:'Free IP review for collaborations', budget:'Pro bono legal review', deadline:inDays(90), domains:['law','music','movies','business'], detail:'We review your compatibility form, ownership split and option agreements before you sign.'}]}),
    U({id:'u17', name:'Studio Kaleido', handle:'kaleido', role:'financer', finType:'Agency', location:'Amsterdam', domains:['art','fashion'], bio:'Creative agency pairing young designers with brands that pay for real projects.',
      calls:[{id:'k6', title:'Sustainable fashion brand partnerships', budget:'Materials plus a paid lookbook', deadline:inDays(45), domains:['fashion','art'], detail:'Upcycling and repair projects. Supervised members can apply with their guardian.'}]}),
    U({id:'u18', name:'Storming Admin', handle:'admin', role:'admin', bio:'Has the final say on report decisions and bans. Moderators’ decisions wait here for approval.'})
  ];
  users.find(u => u.id === 'u5').joinedAt = ago(30);

  const form = (o) => Object.assign({skills:[], hours:3, mode:'remote', location:'', ownership:'credit', share:10, nda:false, minors:false, terms:'', questions:[]}, o);
  const I = (o) => { const i = Object.assign({visibility:'public', license:'standard', status:'open', tags:[], circle:[], review:null, credits:[]}, o); i.versions = (o.versions || [{at:i.createdAt, note:'Filed'}]); i.fp = S.fingerprint(i, i.createdAt); return i; };
  const ideas = [
    I({id:'i1', authorId:'u1', title:'The Lighthouse Keeper’s Daughter', domains:['movies','script'], createdAt:ago(26,3), license:'standard', status:'project', projectId:'p1',
      summary:'A feature script about a girl who inherits a decommissioned lighthouse and finds logbooks predicting storms that haven’t happened yet.',
      body:'Adaeze, 17, inherits her grandmother’s decommissioned lighthouse on the Lagos lagoon. In the lamp room she finds forty years of logbooks, and the last entries describe storms dated next month.\n\nThe film is a slow-burn coastal mystery about inheritance, climate and the people a town forgets. I have a complete first draft (104 pages) and a mood reel.\n\nLooking for a composer who can write for strings and field recordings, a cinematographer who loves night exteriors, and a producer who has shot on the West African coast.',
      tags:['coastal mystery','climate','coming of age','feature film'],
      versions:[{at:ago(26,3), note:'Filed'}, {at:ago(19), note:'Added the logbook mechanic and the Lagos setting'}, {at:ago(6), note:'Updated who I’m looking for after the first draft'}],
      form:form({skills:['composing','cinematography','producing'], hours:6, mode:'hybrid', location:'Lagos or remote', ownership:'split', share:10, nda:true,
        terms:'Contributors keep credit for their own work (score, footage, notes). Story and screenplay rights stay with the writer until a production agreement is signed. The shares below apply to any sale or option of the finished script. Unreleased pages are confidential.',
        questions:[{q:'Have you worked on a feature-length project before?', ideal:'yes', w:2}, {q:'Can you attend two in-person sessions in Lagos?', ideal:'yes', w:1}]})}),
    I({id:'i2', authorId:'u2', title:'Open-source triage app for community clinics', domains:['software','social'], createdAt:ago(18,5), license:'cc-by-nc', status:'project', projectId:'p2',
      summary:'A lightweight, offline-first app that helps volunteer-run clinics triage walk-in patients and cut waiting times.',
      body:'Community clinics run on volunteers and paper queues. Patients wait three hours without knowing whether they will be seen.\n\nI want to build an offline-first web app: a nurse enters symptoms on a cheap tablet, the app suggests an urgency band using a published triage protocol, and patients get an SMS when they are close to the front of the queue.\n\nNeeds: a UX designer who has worked with low-literacy users, someone with a public health or clinical background to check the protocol, and help with data privacy rules.',
      tags:['offline-first','health','triage','open source'],
      form:form({skills:['ux design','public health','privacy law','react'], hours:4, mode:'remote', ownership:'open', minors:true,
        terms:'Code is released under an open-source licence when the pilot ends. Contributors are credited in the repository and in any paper about the pilot. Patient data never leaves the clinic.',
        questions:[{q:'Are you comfortable following health-data privacy rules?', ideal:'yes', w:2}]})}),
    I({id:'i3', authorId:'u3', title:'Score a silent film live from the audience’s heartbeats', domains:['music','shows','research'], createdAt:ago(9,1),
      summary:'A live performance where a string quartet’s tempo follows the average heart rate of the audience, measured by wristbands.',
      body:'We screen a 1920s silent film. Forty volunteers wear cheap pulse wristbands, and their average heart rate drives the tempo and density of a score I have written in modules. When the audience is tense, the music tightens.\n\nI want to test whether shared physiology changes how a crowd remembers a film, so a researcher who can design a simple study would be ideal. I also need someone to build the wristband-to-MIDI bridge, and a venue partner.',
      tags:['live score','biofeedback','silent film','audience research'],
      form:form({skills:['arduino','midi','study design','venue booking'], hours:4, mode:'in-person', location:'Berlin', ownership:'revshare', share:20,
        terms:'Lena owns the score and the performance concept. Contributors share 20% of ticket and recording revenue, split equally if there is more than one. Study data is anonymised and published openly.',
        questions:[{q:'Can you be in Berlin for rehearsals in February?', ideal:'yes', w:2}]})}),
    I({id:'i4', authorId:'u5', title:'Upcycled school-uniform capsule', domains:['fashion','art'], createdAt:ago(7,4), license:'cc-by-nc', review:'approved',
      summary:'Turning outgrown school uniforms into a small capsule collection, with a swap day at my school.',
      body:'Every summer my school throws away bags of uniforms that don’t fit anyone. I’ve sketched six pieces: a bomber, a pleated skirt, two bags, a bucket hat and a patchwork shirt, all reusing blazers and shirts.\n\nI’d love help from someone who knows pattern cutting and how to run a small swap event. My mum supervises this account.',
      tags:['upcycling','school','capsule collection','sustainability'],
      form:form({skills:['pattern cutting','sewing','event planning'], hours:3, mode:'remote', ownership:'credit', minors:true,
        terms:'Sam keeps credit for the designs. Helpers are credited on every piece and in the lookbook. Nothing is sold without Sam’s guardian agreeing.',
        questions:[{q:'Are you happy to talk only in the project space, where Sam’s guardian can read along?', ideal:'yes', w:2}]})}),
    I({id:'i5', authorId:'u4', title:'Plain-language contracts for creative collaborations', domains:['law','business'], createdAt:ago(12), license:'cc-by',
      summary:'A library of one-page agreements that artists can actually read, covering credit, splits and what happens if someone leaves.',
      body:'Most collaboration disputes I see start with no agreement at all, because the templates are twenty pages of legalese.\n\nI want to write one-page agreements in plain language: co-writing, band splits, short film crews, hackathon teams. Each would be reviewed by lawyers in at least three countries. I’m looking for creators to tell me where these things go wrong, and a designer to make them readable.',
      tags:['contracts','plain language','creator rights'],
      form:form({skills:['contract law','information design','music business'], hours:2, mode:'remote', ownership:'open',
        terms:'All templates are published under CC BY 4.0. Contributors are credited on each template they worked on.'})}),
    I({id:'i6', authorId:'u12', title:'Clinic queue app for community health centers', domains:['software','business'], createdAt:ago(3,2),
      summary:'An offline app that helps volunteer clinics triage walk-in patients and send an SMS when it’s their turn.',
      body:'Community clinics run on volunteers and paper queues, and patients wait hours. An offline-first tablet app where a nurse enters symptoms and gets an urgency band from a triage protocol, and patients get an SMS near the front of the queue.\n\nPlanning to sell it as a subscription to clinic networks.',
      tags:['health','saas','triage'],
      form:form({skills:['react','sales'], hours:10, ownership:'credit'})}),
    I({id:'i7', authorId:'u9', title:'The Lightkeeper’s Girl', domains:['movies','script'], createdAt:ago(20,6),
      summary:'A teenage girl inherits an old lighthouse and discovers logbooks that predict storms before they happen.',
      body:'A girl inherits her grandmother’s decommissioned lighthouse on a lagoon. In the lamp room she finds decades of logbooks whose last entries describe storms dated next month. A coastal mystery about inheritance, climate and a forgotten town. Looking for a producer and a composer.',
      tags:['mystery','climate','feature film'], form:form({skills:['producing','composing']})}),
    I({id:'i8', authorId:'u14', title:'Forum theatre with residents facing eviction', domains:['plays','social'], createdAt:ago(5), visibility:'network', license:'cc-by-nc',
      summary:'Residents act out a real eviction hearing, and the audience can stop the scene and try a different approach.',
      body:'Forum theatre lets the audience step in. I’m working with a tenants’ union in Valencia to build a 40-minute piece from residents’ real hearings.\n\nWe need a playwright to shape the scenes without losing people’s own words, and a social worker to make sure no one is put at risk by telling their story.',
      tags:['forum theatre','housing','community'],
      form:form({skills:['playwriting','social work','spanish'], hours:3, mode:'hybrid', location:'Valencia', ownership:'credit',
        terms:'Residents own their stories and can withdraw them at any time. The script is credited to the company and the residents.',
        questions:[{q:'Do you speak Spanish?', ideal:'yes', w:2}]})}),
    I({id:'i9', authorId:'u1', title:'Anthology series about night-shift workers', domains:['shows','script'], createdAt:ago(2,1), visibility:'private',
      summary:'Six half-hour episodes, each following a different night-shift worker in the same city on the same night.',
      body:'A bus driver, a baker, an ICU nurse, a security guard, a radio host and a sex-line operator. Their stories cross at 4:12 a.m. when the city loses power. Still a private draft.',
      tags:['anthology','night shift','tv series'], form:form({skills:['screenwriting'], ownership:'split'})}),
    I({id:'i10', authorId:'u5', title:'Sticker zine about climate anxiety', domains:['art'], createdAt:ago(0,5), review:'pending', license:'cc-by-nc',
      summary:'A 16-page zine of stickers and short notes for teens who feel overwhelmed by climate news.',
      body:'Each page has a sticker and one small thing you can actually do this week. I want to print 200 and leave them in school libraries.',
      tags:['zine','stickers','climate'], form:form({skills:['risograph printing','writing'], minors:true})}),
    I({id:'i11', authorId:'u3', title:'A sound map of Lagos markets', domains:['music','research','software'], createdAt:ago(120), status:'project', projectId:'p3', license:'cc-by',
      summary:'Field recordings of six Lagos markets on an interactive map, with short stories from the traders.',
      body:'Balogun, Oyingbo, Mile 12, Lekki Arts, Computer Village and Ita Faji, recorded at dawn, noon and closing. Each pin plays a recording and a trader’s story.',
      tags:['field recording','sound map','markets'], form:form({skills:['react','maps'], ownership:'split', share:40})}),
    I({id:'i12', authorId:'u13', title:'Rental wardrobe for small theatre companies', domains:['fashion','plays','business'], createdAt:ago(15),
      summary:'A shared costume library that small theatre companies borrow from instead of building every show from scratch.',
      body:'Small companies spend a third of their budget on costumes that are worn for three weeks and then stored in someone’s garage. A shared, catalogued wardrobe with a simple booking calendar would fix that.',
      tags:['costume','circular fashion','theatre'], form:form({skills:['logistics','web','costume design'], hours:3, mode:'hybrid', location:'Hamburg', ownership:'split', share:15})})
  ];

  const C = (o) => Object.assign({visibility:'public', answers:{}, acceptsOwnership:true, agreed:true, skills:[]}, o);
  const contributions = [
    C({id:'c1', ideaId:'i1', userId:'u3', role:'Composer', status:'accepted', at:ago(17), skills:['composing'], hours:6, mode:'hybrid', answers:{0:'yes', 1:'yes'},
      message:'I’d write for a small string section plus hydrophone recordings from the lagoon. I’ve scored two features and a lot of short film.'}),
    C({id:'c2', ideaId:'i1', userId:'u14', role:'Producer', status:'pending', visibility:'private', at:ago(4), skills:['producing'], hours:5, mode:'hybrid', answers:{0:'yes', 1:'no'},
      message:'I’ve line-produced two features in Spain and one in Dakar. Happy to build the budget and look for co-production money.'}),
    C({id:'c3', ideaId:'i2', userId:'u4', role:'Privacy and legal', status:'accepted', at:ago(15), skills:['privacy law'], hours:3, mode:'remote', answers:{0:'yes'},
      message:'I can map what health-data rules apply in each pilot country and write the consent screens with you.'}),
    C({id:'c4', ideaId:'i3', userId:'u2', role:'Wristband-to-MIDI bridge', status:'pending', at:ago(6), skills:['arduino','midi'], hours:4, mode:'remote', answers:{0:'no'},
      message:'I’ve built BLE-to-MIDI bridges before. I can do it remotely and send you a box that just works.'}),
    C({id:'c5', ideaId:'i4', userId:'u13', role:'Pattern cutter', status:'pending', at:ago(3), skills:['pattern cutting','sewing','event planning'], hours:3, mode:'remote', answers:{0:'yes'},
      message:'Blazers are perfect for bombers. I can turn your sketches into patterns and help plan the swap day.'}),
    C({id:'c6', ideaId:'i11', userId:'u2', role:'Map developer', status:'accepted', at:ago(115), skills:['react'], hours:5, mode:'remote',
      message:'I’ll build the map and make it work offline in the markets.'}),
    C({id:'c7', ideaId:'i2', userId:'u5', role:'Icon illustrator', status:'awaiting-guardian', at:ago(0,8), skills:['ux design'], hours:2, mode:'remote', answers:{0:'yes'},
      message:'I could draw simple symptom icons so people who can’t read well can still use it.'})
  ];

  const comments = [
    {id:'m1', ideaId:'i1', userId:'u3', text:'The logbook idea is gorgeous. Would the storms ever be heard before they’re seen?', at:ago(18)},
    {id:'m2', ideaId:'i1', userId:'u1', text:'Yes, that’s the plan. The sound arrives a scene early every time.', at:ago(17,20)},
    {id:'m3', ideaId:'i1', userId:'u6', text:'We’d like to read the draft when the next pass is done.', at:ago(5)},
    {id:'m4', ideaId:'i2', userId:'u4', text:'You’ll want consent screens that work for people who can’t read well. Happy to help.', at:ago(16)},
    {id:'m5', ideaId:'i2', userId:'u7', text:'This fits our community health call. Please pitch it.', at:ago(14)},
    {id:'m6', ideaId:'i4', userId:'u13', text:'Love the bomber. Blazers have great interfacing you can reuse.', at:ago(3)},
    {id:'m7', ideaId:'i4', userId:'u1', text:'Do a lookbook shoot at the swap day!', at:ago(2)},
    {id:'m8', ideaId:'i3', userId:'u2', text:'Pulse wristbands drift a lot. I’d smooth over ten seconds.', at:ago(6)},
    {id:'m9', ideaId:'i6', userId:'u2', text:'This is my triage idea, filed 15 days earlier, almost word for word.', at:ago(2)},
    {id:'m10', ideaId:'i5', userId:'u13', text:'Costume departments need one of these for loaned pieces.', at:ago(8)}
  ];

  const projects = [
    {id:'p1', ideaId:'i1', ownerId:'u1', title:'The Lighthouse Keeper’s Daughter', visibility:'public', status:'active', createdAt:ago(15), license:'standard', ownership:'split',
      desc:'Developing the feature script and score together, aiming for a financier-ready draft and a 3-minute proof-of-concept scene.',
      members:[{userId:'u1', role:'Writer and lead', share:90}, {userId:'u3', role:'Composer', share:10}],
      discussion:[{id:'d1', userId:'u1', text:'Uploaded draft v3. Act two is still long. I want the logbook reveal earlier.', at:ago(10)},
        {id:'d2', userId:'u3', text:'Recorded the lagoon at night with the hydrophone. There’s a low hum that could be the storm motif.', at:ago(8)},
        {id:'d3', userId:'u1', text:'Yes! Let’s build the motif around it.', at:ago(8,-2)}],
      files:[{id:'f1', name:'Lighthouse_draft_v3.pdf', size:412000, type:'application/pdf', by:'u1', at:ago(10)},
        {id:'f2', name:'lagoon_hum_motif.wav', size:5800000, type:'audio/wav', by:'u3', at:ago(8)}],
      log:[{id:'l1', type:'in-person', by:'u1', text:'Table read at Lena’s studio with four actors. Act two cut by 9 pages.', at:ago(7)},
        {id:'l2', type:'milestone', by:'u1', text:'Draft v3 locked for financier reads.', at:ago(4)}],
      tools:[{id:'gdrive', url:'https://drive.google.com/drive/folders/lighthouse-sample', label:'Script and mood reel'}]},
    {id:'p2', ideaId:'i2', ownerId:'u2', title:'Clinic triage (open source)', visibility:'public', status:'active', createdAt:ago(14), license:'cc-by-nc', ownership:'open',
      desc:'Building the offline-first pilot with two clinics in Bengaluru. Protocol review and consent screens first.',
      members:[{userId:'u2', role:'Lead developer', share:50}, {userId:'u4', role:'Privacy and legal', share:50}],
      discussion:[{id:'d4', userId:'u4', text:'Draft consent flow is in the files. Three screens, icons on every step.', at:ago(9)},
        {id:'d5', userId:'u2', text:'Offline sync works. Next: SMS gateway that doesn’t cost a fortune.', at:ago(5)}],
      files:[{id:'f3', name:'consent_flow_v1.fig', size:2300000, type:'application/octet-stream', by:'u4', at:ago(9)},
        {id:'f4', name:'triage_protocol_notes.txt', size:96, type:'text/plain', by:'u2', at:ago(12), data:'data:text/plain;charset=utf-8,' + encodeURIComponent('Triage bands\n1 Red: see now\n2 Amber: within 30 min\n3 Green: within 2 h\n4 Blue: advice only\n')}],
      log:[{id:'l3', type:'in-person', by:'u2', text:'Visited Jayanagar clinic. Nurses want a big “next patient” button, nothing else.', at:ago(10)},
        {id:'l4', type:'update', by:'u2', text:'Offline sync and urgency bands done. 41 tests passing.', at:ago(5)}],
      tools:[{id:'github', url:'https://github.com/example/clinic-triage', label:'clinic-triage'}, {id:'discord', url:'https://discord.gg/example', label:'Build chat'}]},
    {id:'p3', ideaId:'i11', ownerId:'u3', title:'Lagos Market Sound Map', visibility:'public', status:'completed', createdAt:ago(110), completedAt:ago(60), license:'cc-by', ownership:'split',
      desc:'Six markets, 72 recordings, 30 trader stories, released as a map and an album.',
      members:[{userId:'u3', role:'Field recordist and lead', share:60}, {userId:'u2', role:'Map developer', share:40}],
      discussion:[{id:'d6', userId:'u3', text:'Album is live. Thank you for making the map work on 3G.', at:ago(60)}],
      files:[], log:[{id:'l5', type:'milestone', by:'u3', text:'Launched at Lekki Arts market with the traders.', at:ago(60)}],
      tools:[{id:'github', url:'https://github.com/example/lagos-sound-map', label:'lagos-sound-map'}, {id:'spotify', url:'https://open.spotify.com/album/example', label:'Market Sounds (album)'}]}
  ];

  const ratings = [
    {id:'r1', from:'u3', to:'u2', projectId:'p3', stars:5, text:'Shipped the map two weeks early and it works on 3G.', at:ago(59)},
    {id:'r2', from:'u2', to:'u3', projectId:'p3', stars:5, text:'Generous, organised, and great with the traders.', at:ago(59)},
    {id:'r3', from:'u4', to:'u1', projectId:null, stars:5, text:'Clear about credit from day one.', at:ago(90)},
    {id:'r4', from:'u14', to:'u1', projectId:null, stars:4, text:'Strong writer, deadlines slipped a little.', at:ago(140)},
    {id:'r5', from:'u1', to:'u4', projectId:null, stars:5, text:'Made the contract readable for everyone.', at:ago(90)},
    {id:'r6', from:'u1', to:'u14', projectId:null, stars:5, text:'Calm producer, honest budgets.', at:ago(140)},
    {id:'r7', from:'u2', to:'u12', projectId:null, stars:2, text:'Went quiet mid-project and kept the repo private.', at:ago(70)},
    {id:'r8', from:'u14', to:'u12', projectId:null, stars:2, text:'Presented the team’s pitch as his own.', at:ago(50)},
    {id:'r9', from:'u4', to:'u12', projectId:null, stars:3, text:'Fine work, poor communication.', at:ago(40)},
    {id:'r10', from:'u3', to:'u13', projectId:null, stars:5, text:'Costumes that sound good on stage, too.', at:ago(100)}
  ];

  const reports = [
    {id:'x1', by:'u1', target:'u9', ideaId:'i7', originalId:'i1', reason:'theft', details:'Reposted my lighthouse script idea with the names changed.', status:'banned', at:ago(19), decidedAt:ago(18),
      decision:'Confirmed. Same premise, structure and wording, filed six days after the original. Permanent ban.'},
    {id:'x2', by:'u2', target:'u12', ideaId:'i6', originalId:'i2', reason:'theft', details:'Almost word for word my clinic triage idea, now pitched as a paid product.', status:'open', at:ago(2)},
    {id:'x3', by:'u4', target:'u8', reason:'spam', details:'Sent me and at least a dozen others the same copy-pasted “exclusive offer” in one afternoon.', status:'open', at:ago(1)}
  ];

  /* moderators' decisions on reports and bans wait for the admin */
  const approvals = [
    {id:'q1', kind:'report', reportId:'x3', target:'u8', action:'warn', note:'Same offer sent to 14 people in one day. A first warning about mass messages.', by:'u11', status:'pending', at:ago(0,3)},
    {id:'q0', kind:'report', reportId:'x1', target:'u9', action:'ban', note:'Confirmed. Same premise, structure and wording, filed six days after the original. Permanent ban.', by:'u11', status:'approved', at:ago(18,5), decidedAt:ago(18), decidedBy:'u18'}
  ];

  const guardian = [
    {id:'g0', minorId:'u5', guardianId:'u10', kind:'account', detail:'Confirm Sam’s supervised account', status:'approved', at:ago(30), decidedAt:ago(30)},
    {id:'g1', minorId:'u5', guardianId:'u10', kind:'social', detail:'Connect YouTube (@samdraws) to Sam’s profile', data:{net:'youtube', handle:'@samdraws'}, status:'pending', at:ago(1)},
    {id:'g2', minorId:'u5', guardianId:'u10', kind:'share', detail:'Share Sam’s contact details with Elena Voss (adult)', ref:'u13', status:'pending', at:ago(1,3)},
    {id:'g3', minorId:'u5', guardianId:'u10', kind:'contribute', detail:'Send a contribution to “Open-source triage app for community clinics” by Arjun Rao (adult)', ref:'c7', status:'pending', at:ago(0,8)}
  ];

  const interests = [
    {id:'f1', financerId:'u6', projectId:'p1', kind:'Development deal', amount:'$15,000 option, 18 months', message:'We’d like to option the script and attach a director from our slate.', status:'pending', at:ago(3)},
    {id:'f2', financerId:'u7', projectId:'p2', kind:'Grant', amount:'$20,000', message:'Funded from our community health call. Quarterly updates, please.', status:'accepted', at:ago(9)},
    {id:'f3', financerId:'u8', ideaId:'i3', kind:'Label deal', amount:'Recording and release', message:'If the performance is recorded, we’d release the score.', status:'pending', at:ago(2)}
  ];

  const notes = [
    {to:'u1', text:'Tomás Herrera sent a private contribution to “The Lighthouse Keeper’s Daughter”', href:'#idea-i1', at:ago(4)},
    {to:'u1', text:'Northlight Pictures offered a development deal on your project', href:'#project-p1', at:ago(3)},
    {to:'u2', text:'Your report about Jordan Blake is with Trust & Safety', href:'#safety', at:ago(2)},
    {to:'u3', text:'Tidewater Records is interested in “Score a silent film live”', href:'#idea-i3', at:ago(2)},
    {to:'u5', text:'Elena Voss wants to contribute to “Upcycled school-uniform capsule”', href:'#idea-i4', at:ago(3)},
    {to:'u10', text:'Sam asked to send a contribution to an adult’s idea', href:'#safety', at:ago(0,8)},
    {to:'u10', text:'Sam asked to share contact details with Elena Voss', href:'#safety', at:ago(1,3)},
    {to:'u11', text:'New theft report: Arjun Rao about Jordan Blake', href:'#safety', at:ago(2)},
    {to:'u11', text:'A supervised member’s post is waiting for review', href:'#safety', at:ago(0,5)},
    {to:'u18', text:'Storming Trust & Safety asks to warn Tidewater Records after a report', href:'#safety', at:ago(0,3)}
  ].map((n, k) => Object.assign({id:'n' + k, read:false}, n));

  return {v:2, meId:'u1', users, ideas, contributions, comments, projects, ratings, reports, approvals, guardian, interests, notes, pitches:[], shares:[]};
}

/* ---------- persistence ---------- */
const KEY = 'storming-demo-v1';
S.load = () => {
  /* sample data saved by an older version of the demo starts over */
  try { const raw = localStorage.getItem(KEY); if (raw) { S.db = JSON.parse(raw); if (S.db && S.db.v === 2) return; } } catch (e) {}
  S.db = seed(); S.save();
};
S.save = () => { try { localStorage.setItem(KEY, JSON.stringify(S.db)); return true; } catch (e) { return false; } };
S.reset = () => { S.db = seed(); S.save(); };
S.uid = p => p + Date.now().toString(36).slice(-5) + Math.random().toString(36).slice(2, 5);
S.empty = () => ({v:2, meId:null, users:[], ideas:[], contributions:[], comments:[], projects:[], ratings:[], reports:[], approvals:[], guardian:[], interests:[], notes:[], pitches:[], shares:[]});
S.blankForm = () => ({skills:[], hours:3, mode:'remote', location:'', ownership:'credit', share:10, nda:false, minors:false, terms:'', questions:[]});

/* ---------- one entry point for every change ---------- */
S.live = false;
S.act = (name, ...args) => Promise.resolve().then(() => (S.live ? Cloud : Demo)[name](...args));
S.errText = e => {
  const m = String((e && (e.message || e.error_description || e.msg)) || e || '');
  if (/Failed to fetch|NetworkError|Load failed|fetch the Supabase/i.test(m)) return 'Couldn’t reach Storming. Check your connection and try again.';
  if (/Database error saving new user/i.test(m)) return 'We couldn’t create that account. The handle may be taken; try another.';
  if (/Invalid login credentials/i.test(m)) return 'That email and password don’t match an account.';
  if (/Email not confirmed/i.test(m)) return 'Confirm your email first: open the link we sent you.';
  if (/row-level security|permission denied|can't do this yet/i.test(m))
    return S.db && S.declined(S.me()) ? 'Your guardian declined your account, so for now you can keep private drafts only.' : 'You can’t do that here.';
  if (/duplicate key/i.test(m)) return 'That’s already been done.';
  if (/violates check constraint/i.test(m)) return 'Something in the form isn’t allowed. Check it and try again.';
  if (/JWT|refresh token/i.test(m)) return 'Your session expired. Sign in again.';
  return m || 'Something went wrong.';
};

/* ---------- lookups ---------- */
S.user = id => S.db.users.find(u => u.id === id);
S.me = () => S.user(S.db.meId);
S.idea = id => S.db.ideas.find(i => i.id === id);
S.project = id => S.db.projects.find(p => p.id === id);
S.contrib = id => S.db.contributions.find(c => c.id === id);

S.age = u => {
  if (!u || !u.dob) return null;
  const d = new Date(u.dob + 'T12:00:00'), n = new Date();
  let a = n.getFullYear() - d.getFullYear(); const m = n.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && n.getDate() < d.getDate())) a--;
  return a;
};
/* live profiles carry a `minor` flag; birth dates stay private */
S.isMinor = u => !!u && u.role === 'creator' && ('minor' in u ? !!u.minor : S.age(u) !== null && S.age(u) < 18);
/* admins can do everything moderators can, and approve moderators' decisions on reports and bans */
S.isMod = u => !!u && (u.role === 'moderator' || u.role === 'admin');
S.isAdmin = u => !!u && u.role === 'admin';
S.isFin = u => !!u && u.role === 'financer';
S.isGuardianOf = (g, minorId) => !!g && S.user(minorId)?.guardianId === g.id;
S.minorsOf = g => S.db.users.filter(u => u.guardianId === g.id);
S.rep = id => { const r = S.db.ratings.filter(x => x.to === id); return {n:r.length, avg:r.length ? r.reduce((s, x) => s + x.stars, 0) / r.length : null}; };
S.flagged = id => { const u = S.user(id), r = S.rep(id); return u.status === 'active' && !u.flagCleared && r.n >= 3 && r.avg < 2.5; };
S.inNetwork = (a, b) => a === b || (S.user(a)?.network || []).includes(b);
/* an adult and a supervised member may only interact through the minor's guardian */
S.crossesAge = (a, b) => (S.isMinor(a) && !S.isMinor(b) && !S.isGuardianOf(b, a.id)) || (S.isMinor(b) && !S.isMinor(a) && !S.isGuardianOf(a, b.id));

S.canSeeIdea = (i, me) => {
  if (!i) return false;
  const a = S.user(i.authorId);
  if (S.isMod(me)) return true;
  if (me && i.authorId === me.id) return true;
  if (me && a.guardianId === me.id) return true;
  if (a.status === 'banned' || i.removed) return false;
  if (i.review === 'pending' || i.review === 'rejected') return false;
  if (me && S.db.contributions.some(c => c.ideaId === i.id && c.userId === me.id && c.status === 'accepted')) return true;
  if (i.visibility === 'public') return true;
  if (!me) return false;
  if (i.visibility === 'network') return S.inNetwork(i.authorId, me.id);
  if (i.visibility === 'circle') return i.circle.includes(me.id);
  return false;
};
S.canSeeContrib = (c, me) => {
  if (!me) return c.visibility === 'public';
  const i = S.idea(c.ideaId);
  if (S.isMod(me) || c.userId === me.id || i.authorId === me.id) return true;
  if (S.isGuardianOf(me, c.userId) || S.isGuardianOf(me, i.authorId)) return true;
  if (S.user(c.userId).status === 'banned') return false;
  return c.visibility === 'public' && c.status !== 'awaiting-guardian' && c.status !== 'withdrawn';
};
S.isMember = (p, uid) => p.members.some(m => m.userId === uid);
S.canSeeProject = (p, me) => {
  if (!p) return false;
  if (p.visibility === 'public') return true;
  if (!me) return false;
  return S.isMod(me) || S.isMember(p, me.id) || p.members.some(m => S.isGuardianOf(me, m.userId));
};
S.socialsVisible = (u, viewer) => {
  if (!viewer) return !S.isMinor(u);
  if (viewer.id === u.id || S.isMod(viewer) || S.isGuardianOf(viewer, u.id)) return true;
  if (u.status === 'banned') return false;
  if (!S.isMinor(u)) return true;
  return S.db.shares.some(s => s.from === u.id && s.to === viewer.id);
};

/* ---------- Idea ID: semantic matches with timestamps ---------- */
S.earlierMatches = (i, min = S.MATCH) => S.db.ideas
  .filter(o => o.id !== i.id && o.authorId !== i.authorId && o.createdAt < (i.createdAt || Date.now()))
  .map(o => ({idea:o, sim:S.similarity(i, o)})).filter(m => m.sim >= min).sort((a, b) => b.sim - a.sim);
S.laterMatches = i => S.db.ideas
  .filter(o => o.id !== i.id && o.authorId !== i.authorId && o.createdAt > i.createdAt)
  .map(o => ({idea:o, sim:S.similarity(i, o)})).filter(m => m.sim >= S.MATCH).sort((a, b) => b.sim - a.sim);
S.related = (i, me) => S.db.ideas
  .filter(o => o.id !== i.id && o.authorId !== i.authorId && S.canSeeIdea(o, me) && S.user(o.authorId).status !== 'banned')
  .map(o => ({idea:o, sim:S.similarity(i, o) + (o.domains.some(d => i.domains.includes(d)) ? .05 : 0)}))
  .filter(m => m.sim > .06 && m.sim < S.MATCH).sort((a, b) => b.sim - a.sim).slice(0, 3);

/* ---------- compatibility ---------- */
S.compat = (form, ans, user) => {
  const parts = [];
  const need = form.skills || [], have = new Set((ans.skills || []).map(s => s.toLowerCase()));
  const hit = need.filter(s => have.has(s.toLowerCase())).length;
  parts.push({k:'Skills asked for', got:Math.round((need.length ? hit / need.length : 1) * 35), max:35, note:need.length ? `${hit} of ${need.length}` : 'none listed'});
  const h = +ans.hours || 0;
  parts.push({k:'Time per week', got:Math.round(Math.min(1, h / (form.hours || 1)) * 15), max:15, note:`${h} of ${form.hours} h`});
  const modeOk = form.mode === 'hybrid' || ans.mode === 'hybrid' || ans.mode === form.mode;
  parts.push({k:'Working mode', got:modeOk ? 10 : 3, max:10, note:`${S.MODES[ans.mode] || '–'} vs ${S.MODES[form.mode]}`});
  parts.push({k:'Ownership terms', got:ans.acceptsOwnership ? 15 : 0, max:15, note:ans.acceptsOwnership ? 'accepted' : 'not accepted'});
  const qs = form.questions || [], ws = qs.reduce((s, q) => s + (+q.w || 1), 0);
  const qg = ws ? qs.reduce((s, q, k) => s + ((ans.answers || {})[k] === q.ideal ? (+q.w || 1) : 0), 0) / ws : 1;
  parts.push({k:'Answers', got:Math.round(qg * 15), max:15, note:qs.length ? `${Math.round(qg * 100)}% as hoped` : 'no questions'});
  const r = S.rep(user.id);
  parts.push({k:'Reputation', got:Math.round((r.n ? r.avg / 5 : .7) * 10), max:10, note:r.n ? `${r.avg.toFixed(1)} from ${r.n}` : 'new member'});
  const total = parts.reduce((s, p) => s + p.got, 0);
  return {total, parts, label:total >= 75 ? 'Strong match' : total >= 50 ? 'Good match' : 'Partial match'};
};

/* ---------- mutations ---------- */
S.notify = (to, text, href) => { if (to) S.db.notes.unshift({id:S.uid('n'), to, text, href, at:Date.now(), read:false}); };
S.notifyMods = (text, href) => S.db.users.filter(u => S.isMod(u) && u.status === 'active').forEach(u => S.notify(u.id, text, href));
S.notifyAdmins = (text, href) => S.db.users.filter(u => S.isAdmin(u) && u.status === 'active').forEach(u => S.notify(u.id, text, href));
/* a supervised member whose guardian declined the account keeps private drafts only */
S.declined = u => S.isMinor(u) && u.supervision === 'declined';
/* minors' requests made before their guardian joins wait without a guardianId */
S.askGuardian = (minor, kind, detail, extra = {}) => {
  const g = Object.assign({id:S.uid('g'), minorId:minor.id, guardianId:minor.guardianId, kind, detail, status:'pending', at:Date.now()}, extra);
  S.db.guardian.unshift(g);
  S.notify(minor.guardianId, `${minor.name} needs your approval: ${detail}`, '#safety');
  return g;
};
S.connect = (a, b) => { const A = S.user(a), B = S.user(b); if (!A.network.includes(b)) A.network.push(b); if (!B.network.includes(a)) B.network.push(a); };

S.resolveGuardian = (id, ok) => {
  const g = S.db.guardian.find(x => x.id === id); if (!g || g.status !== 'pending') return;
  const minor = S.user(g.minorId), verdict = ok ? 'approved' : 'declined';
  g.decidedAt = Date.now();
  /* sharing contact details with an adult goes on to Trust & Safety */
  if (g.kind === 'share' && ok) {
    g.status = 'review';
    S.notifyMods(`${minor.name}’s guardian approved sharing contact details with ${S.user(g.ref).name}. It needs your check.`, '#safety');
    S.notify(minor.id, `Your guardian approved: ${g.detail}. Trust & Safety checks it next.`, '#safety');
    return;
  }
  g.status = ok ? 'approved' : 'denied';
  if (g.kind === 'contribute') {
    const c = S.contrib(g.ref); if (c) { c.status = ok ? 'pending' : 'withdrawn'; if (ok) { const i = S.idea(c.ideaId); S.notify(i.authorId, `${minor.name} sent a contribution to “${i.title}”`, '#idea-' + i.id); } }
  } else if (g.kind === 'accept') {
    const c = S.contrib(g.ref); if (c && ok) { c.status = 'accepted'; S.notify(c.userId, `Your contribution to “${S.idea(c.ideaId).title}” was accepted`, '#idea-' + c.ideaId); }
  } else if (g.kind === 'social' && ok) {
    minor.connections[g.data.net] = g.data.handle;
  } else if (g.kind === 'connect' && ok) {
    S.connect(minor.id, g.ref); S.notify(g.ref, `You are now connected with ${minor.name}`, '#profile-' + minor.id);
  } else if (g.kind === 'pitch' && ok) {
    S.db.pitches.unshift(g.data); S.notify(g.data.to, `New pitch from ${minor.name}`, '#financers');
  } else if (g.kind === 'account') {
    minor.supervision = ok ? 'confirmed' : 'declined';
    if (!ok) S.notifyMods(`${minor.name}’s guardian declined their account. It is limited to private drafts.`, '#profile-' + minor.id);
  }
  S.notify(minor.id, `Your guardian ${verdict}: ${g.detail}`, '#safety');
};
/* Trust & Safety's check after a guardian approves sharing contact details with an adult */
S.reviewShare = (id, ok, note) => {
  const g = S.db.guardian.find(x => x.id === id); if (!g || g.status !== 'review') throw new Error('Already decided.');
  const minor = S.user(g.minorId);
  g.status = ok ? 'approved' : 'denied'; g.reviewNote = (note || '').trim(); g.reviewedAt = Date.now();
  if (ok) {
    if (!S.db.shares.some(s => s.from === minor.id && s.to === g.ref)) S.db.shares.push({from:minor.id, to:g.ref, at:Date.now()});
    S.notify(g.ref, `${minor.name} shared their contact details with you`, '#profile-' + minor.id);
  }
  const msg = `Trust & Safety ${ok ? 'approved' : 'declined'}: ${g.detail}${g.reviewNote ? '. ' + g.reviewNote : ''}`;
  S.notify(minor.id, msg, '#safety'); S.notify(g.guardianId, msg, '#safety');
};

S.addIdea = (me, data) => {
  const i = Object.assign({id:S.uid('i'), authorId:me.id, createdAt:Date.now(), status:'open', circle:[], credits:[], review:null}, data);
  i.versions = [{at:i.createdAt, note:'Filed'}];
  i.fp = S.fingerprint(i, i.createdAt);
  if (S.isMinor(me) && i.visibility !== 'private') { i.review = 'pending'; S.notifyMods(`A supervised member’s post is waiting for review`, '#safety'); S.notify(me.guardianId, `${me.name} posted “${i.title}”. It’s waiting for review.`, '#idea-' + i.id); }
  S.db.ideas.unshift(i);
  return i;
};
S.editIdea = (i, data, note) => {
  Object.assign(i, data);
  i.versions.push({at:Date.now(), note:note || 'Edited'});
};

S.accept = (c, me) => {
  const i = S.idea(c.ideaId), who = S.user(c.userId);
  if (S.isMinor(me) && !S.isMinor(who)) {
    c.status = 'awaiting-guardian';
    S.askGuardian(me, 'accept', `Accept ${who.name} (adult) as ${c.role} on “${i.title}”`, {ref:c.id});
    return 'guardian';
  }
  c.status = 'accepted';
  S.notify(c.userId, `${me.name} accepted your contribution to “${i.title}”`, '#idea-' + i.id);
  return 'ok';
};

S.createProject = (i, {title, visibility, desc}) => {
  const acc = S.db.contributions.filter(c => c.ideaId === i.id && c.status === 'accepted');
  const f = i.form, n = acc.length;
  let lead = 100, each = 0;
  if (f.ownership === 'split' || f.ownership === 'revshare') { each = Math.min(+f.share || 0, Math.floor(80 / Math.max(1, n))); lead = 100 - each * n; }
  if (f.ownership === 'open') { each = Math.floor(100 / (n + 1)); lead = 100 - each * n; }
  const p = {id:S.uid('p'), ideaId:i.id, ownerId:i.authorId, title, visibility, desc, status:'active', createdAt:Date.now(), license:i.license, ownership:f.ownership,
    members:[{userId:i.authorId, role:'Lead', share:lead}, ...acc.map(c => ({userId:c.userId, role:c.role || 'Contributor', share:each}))],
    discussion:[], files:[], log:[{id:S.uid('l'), type:'milestone', by:i.authorId, text:'Project started from the idea.', at:Date.now()}], tools:[]};
  S.db.projects.unshift(p);
  i.status = 'project'; i.projectId = p.id;
  acc.forEach(c => S.notify(c.userId, `You’re on the team for “${title}”`, '#project-' + p.id));
  return p;
};

S.rate = (from, to, projectId, stars, text) => {
  S.db.ratings.push({id:S.uid('r'), from, to, projectId, stars:+stars, text, at:Date.now()});
  if (S.flagged(to)) S.notifyMods(`${S.user(to).name} dropped below 2.5 average feedback`, '#safety');
};

S.report = (by, data) => {
  const r = Object.assign({id:S.uid('x'), by, status:'open', at:Date.now()}, data);
  S.db.reports.unshift(r);
  S.notifyMods(`New report: ${S.REPORT_REASONS[r.reason]} (${S.user(r.target).name})`, '#safety');
  return r;
};

/* Moderators decide; an admin approves. These carry out a decision once it's final
   (data.js decides whether it's final yet, like the database does live). */
S.applyReport = (r, action, note) => {
  const t = S.user(r.target);
  r.status = action === 'dismiss' ? 'dismissed' : action === 'warn' ? 'warned' : 'banned';
  r.decidedAt = Date.now(); r.decision = note;
  if (action === 'ban') { S.ban(t.id, note || `Banned after report: ${S.REPORT_REASONS[r.reason]}`); if (r.ideaId && S.idea(r.ideaId)) S.idea(r.ideaId).removed = true; }
  if (action === 'warn') { t.warnings = (t.warnings || 0) + 1; S.notify(t.id, `Trust & Safety warning: ${note || S.REPORT_REASONS[r.reason]}`, '#safety'); }
  S.notify(r.by, `Your report about ${t.name} was ${action === 'dismiss' ? 'dismissed' : action === 'warn' ? 'upheld with a warning' : 'upheld with a ban'}`, '#safety');
};
S.ban = (uid, reason) => { const u = S.user(uid); u.status = 'banned'; u.banReason = reason; u.bannedAt = Date.now(); S.notify(uid, 'Your account has been banned', '#safety'); };
S.unban = uid => { const u = S.user(uid); u.status = 'active'; u.banReason = ''; u.flagCleared = true; S.notify(u.id, 'Your appeal was accepted and your ban was lifted', '#safety'); };

/* what a moderator asks the admin to approve, in words: "ban Kai Mercer after a report" */
S.approvalText = q => {
  const n = S.user(q.target)?.name || 'someone';
  return q.kind === 'ban' ? `ban ${n}` : q.kind === 'unban' ? `lift ${n}’s ban`
    : q.action === 'dismiss' ? `dismiss the report about ${n}` : `${q.action} ${n} after a report`;
};
S.pendingApproval = (kind, key, val) => S.db.approvals.find(q => q.status === 'pending' && q.kind === kind && q[key] === val);
S.askAdmin = (me, o) => {
  if (o.kind === 'report' ? S.pendingApproval('report', 'reportId', o.reportId) : S.pendingApproval(o.kind, 'target', o.target))
    throw new Error('This is already waiting for the admin’s approval.');
  const q = Object.assign({id:S.uid('q'), by:me.id, status:'pending', at:Date.now()}, o);
  S.db.approvals.unshift(q);
  S.notifyAdmins(`${me.name} asks to ${S.approvalText(q)}`, '#safety');
  return 'requested';
};
}
