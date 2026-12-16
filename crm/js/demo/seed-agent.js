/* ==========================================================
   DEMO ONLY · sample leads, tasks, cases, posts, chats and emails
   ========================================================== */
'use strict';

function seedCases() {
  const now = Date.now(), at = d => new Date(now - d * DAY).toISOString();
  const mk = (id, leadId, buyer, project, unit, tcp, done, mod, ago) => {
    const steps = newSteps().map((s, i) => i < done ? { ...s, status: 'Done', doneAt: at(ago + (done - i) * 6), notes: i === 0 ? 'Complete set received.' : '', files: i < 2 ? [{ name: ['requirements.pdf', 'dp-receipt.jpg'][i], size: 120000 }] : [] } : i === done ? { ...s, status: mod || 'In Progress' } : s);
    if (done === 6) steps.forEach(s => { s.status = 'Done'; });
    return { id, leadId, buyer, phone: '0917' + String(Math.random()).slice(2, 9), project, unit, tcp, agent: 'Mikheyla Mago', startedAt: at(60 + done * 5), updatedAt: at(ago), steps };
  };
  return [
    mk('AS1', 'L1506', 'Mark Anthony Cruz', 'Lancaster New City', 'Block 12 Lot 4', 3600000, 2, 'In Progress', 3),
    mk('AS2', '', 'Grace Villareal', 'Elisa Homes', 'Block 3 Lot 9', 4100000, 3, 'Blocked', 6),
    mk('AS3', '', 'Joel Mercado', 'Monte Royale', 'Unit 2B', 5200000, 1, 'In Progress', 19),
    mk('AS4', '', 'Anna Liza Perez', 'Kaia Homes', 'Block 7 Lot 2', 2800000, 6, '', 20),
    mk('AS5', '', 'Ruel Dimaculangan', 'Pleasantfields', 'Block 1 Lot 15', 3300000, 4, 'In Progress', 1)
  ];
}

function seedRecruits() {
  const now = Date.now(), at = d => new Date(now - d * DAY).toISOString(), me = 'Mikheyla Mago', E = RECRUIT_EXPERIENCE;
  return [
    ['Liza Manalo', 'New Applicant', E[0], 'Imus, Cavite', 'Facebook Page', me, .2, 0],
    ['Ramon Ilagan', 'New Applicant', E[1], 'Bacoor, Cavite', 'Job post', me, 1, 1],
    ['Tess Alcantara', 'New Applicant', E[0], 'Tanza, Cavite', 'Walk-in', 'Erwin Baguioan', 2, 2],
    ['Noel Pascua', 'Contacted', E[2], 'General Trias, Cavite', 'Referral', me, 3, -2],
    ['Irene Salonga', 'Contacted', E[1], 'Dasmariñas, Cavite', 'Facebook Page', 'Leniza Pasion', 2, 1],
    ['Dennis Roque', 'Interview', E[2], 'Las Piñas', 'Referral', me, 1, 3],
    ['Mylene Ocampo', 'Interview', E[0], 'Kawit, Cavite', 'Event', 'Erwin Baguioan', 5, -1],
    ['Arvin Tolentino', 'Training', E[1], 'Imus, Cavite', 'Job post', me, 2, 4],
    ['Cherry Magno', 'Onboarded', E[3], 'Silang, Cavite', 'Referral', me, 8, null],
    ['Bong Evangelista', 'Not Proceeding', E[0], 'Cavite City', 'Facebook Page', me, 12, null]
  ].map(([name, stage, experience, area, source, recruiter, ago, follow], i) => ({
    id: 'R' + (100 + i), name, stage, experience, area, source, recruiter, phone: '0917555' + (1000 + i * 37), email: name.toLowerCase().replace(/[^a-z]/g, '') + '@example.com',
    followUpDate: follow === null ? '' : iso(now + follow * DAY), notes: '', createdAt: at(ago + 4), lastActivityAt: at(ago), activities: [{ id: 'AR' + i, type: 'System', text: 'Recruit added', at: at(ago + 4) }]
  }));
}

function seedComms() {
  const now = Date.now(), at = h => new Date(now - h * 36e5).toISOString();
  const cv = (id, pageId, name, leadId, unread, msgs) => ({ id, pageId, name, channel: 'Messenger', profileLink: '', leadId, unread, messages: msgs.map(([from, text, h], i) => ({ id: id + '-' + i, from, text, at: at(h) })) });
  return {
    posts: [
      { id: 'P1', project: 'Lancaster New City', caption: 'Own a home in Cavite! 3-bedroom units with flexible payment terms. Message us to book a site tour this weekend.', image: 'lancaster.jpg', status: 'Published', when: at(30) },
      { id: 'P2', project: 'Elisa Homes', caption: 'New price list is out for Elisa Homes. Reserve your lot with a small downpayment.', image: '', status: 'Scheduled', when: iso(now + 2 * DAY) + 'T09:00' },
      { id: 'P3', project: '', caption: 'Tips for first-time buyers: prepare your valid ID, proof of income and a list of must-haves.', image: '', status: 'Draft', when: at(5) }
    ],
    pages: [
      { id: 'pg1', name: 'Test Page' }, { id: 'pg2', name: 'Pineview Tanza Cavite' },
      { id: 'pg3', name: 'Monte Royale Subdivision Imus Cavite' }, { id: 'pg4', name: 'RealEstate AI Test' }
    ],
    convos: [
      cv('C1', 'pg1', 'Rowena Delos Santos', 'L1501', 2, [['me', 'Hi Rowena! Your site tour is set for Saturday 10am.', 30], ['them', 'Thank you! Can I bring my husband?', 5], ['them', 'Also, is parking available?', 4.9]]),
      cv('C2', 'pg2', 'Paolo Navarro', 'L1502', 0, [['them', 'Can you send the updated price for the 2-storey unit?', 20], ['me', 'Sending it over now, Paolo.', 19]]),
      cv('C3', 'pg1', 'Maricar Estrada', '', 1, [['them', 'Hello, how much is the downpayment for Pleasantfields?', 1.5]]),
      cv('C4', 'pg3', 'Jun Dela Cruz', '', 0, [['them', 'Interested in a 2 bedroom near Manila', 50], ['me', 'Happy to help! What is your budget range?', 49]]),
      cv('C5', 'pg2', 'Camille Reyes', 'L1503', 0, [['me', 'Good day Camille, any questions on Southdale Villas?', 80], ['them', 'Will reply after talking to my partner', 70]]),
      cv('C6', 'pg4', 'Gerald Carvajal', '', 0, [['me', 'Hi Gerald! Thanks for your interest in our model units.', 200], ['them', 'Ok po, salamat.', 190]]),
      cv('C7', 'pg1', 'Josh Aguas', '', 0, [['them', 'how to apply?', 300]])
    ],
    emails: [
      { id: 'CMP-1794190482497', subject: 'Ilang Potential Buyers Na Kaya ang Nawala Dahil Hindi Mo Na-Follow Up?', body: 'Hi team,\n\nA quick reminder to follow up on every inquiry within 24 hours.\n\nThank you!', audience: 'Role: Agent', recipients: 63, opened: 18, status: 'Sent', at: at(24 * 24) },
      { id: 'CMP-1793358644763', subject: 'Price Update ng Avida', body: 'Hi Paolo,\n\nAttached is the latest Avida price update.\n\nBest regards', audience: '1 buyer email', to: 'paolo@example.com', leadId: 'L1502', recipients: 1, opened: 1, status: 'Sent', at: at(24 * 33) },
      { id: 'CMP-1792038672524', subject: 'Demo with Rayla', body: 'Hi,\n\nHere is the demo schedule we discussed.\n\nThanks', audience: '1 specific recipient', to: 'rayla@example.com', recipients: 1, opened: 1, status: 'Sent', at: at(24 * 48) },
      { id: 'CMP-1791881455494', subject: 'update', body: 'Quick update on the project timeline.', audience: '1 specific recipient', to: 'client@example.com', recipients: 1, opened: 0, status: 'Sent', at: at(24 * 50) },
      { id: 'CMP-1796000000001', subject: 'Site tour confirmation', body: 'Hi Carlo,\n\nThis confirms your site tour.', audience: '1 buyer email', to: 'carlo@example.com', leadId: 'L1510', recipients: 1, opened: 0, status: 'Draft', at: at(3) }
    ],
    replies: [
      { id: 'RP1', client: 'Rowena Delos Santos', email: 'rowena@example.com', leadId: 'L1501', repliedTo: 'Site tour confirmation', lastMessage: 'Hi, confirming we will attend the site tour. Please send the exact location.', lastReply: at(6), thread: [{ from: 'me', text: 'Hi Rowena, this confirms your site tour on Saturday.', at: at(30) }, { from: 'them', text: 'Hi, confirming we will attend the site tour. Please send the exact location.', at: at(6) }] },
      { id: 'RP2', client: 'Bea Fernandez', email: 'bea@example.com', leadId: 'L1507', repliedTo: 'Welcome to Inner SPARC', lastMessage: 'Could you share the available bank and Pag-IBIG financing options?', lastReply: at(28), thread: [{ from: 'me', text: 'Welcome to Inner SPARC! Happy to help you find a home.', at: at(50) }, { from: 'them', text: 'Could you share the available bank and Pag-IBIG financing options?', at: at(28) }] }
    ]
  };
}

function seedDemo() {
  const now = Date.now();
  const at = d => new Date(now - d * DAY).toISOString();
  const fu = o => (o === null ? '' : iso(new Date(now + o * DAY)));
  const phone = i => '09' + String(170000000 + i * 7311493).slice(0, 9);
  let n = 0;
  const mk = (name, temp, stage, budget, source, project, created, last, follow, notes = '', awaiting = false) => {
    n++;
    const id = 'L' + (1500 + n);
    return {
      id, name, email: name.toLowerCase().replace(/[^a-z]/g, '') + '@example.com', phone: phone(n),
      temperature: temp, stage, budget, source, project, agent: 'Mikheyla Mago',
      createdAt: at(created), lastActivityAt: at(last), followUpDate: fu(follow), notes, awaitingReply: awaiting,
      activities: [
        { id: 'A' + id + 'a', type: 'System', text: 'Lead created', at: at(created) },
        ...(last < created ? [{ id: 'A' + id + 'b', type: 'Call', text: 'Intro call, discussed budget and preferred unit.', at: at(last) }] : [])
      ]
    };
  };
  const leads = [
    mk('Rowena Delos Santos', 'Hot', 'Site Tour', 3900000, 'Facebook Page', 'Lancaster New City', 12, 0.2, 0, 'Tour confirmed for Saturday 10am.'),
    mk('Paolo Navarro', 'Hot', 'Presentation Stage', 4500000, 'Referral', 'Elisa Homes', 9, 1.2, -1, '', true),
    mk('Camille Reyes', 'Warm', 'Qualifying Stage', 2800000, 'Paid Ad', 'Southdale Villas', 7, 3.4, 1),
    mk('Jerome Villanueva', 'Warm', 'Inquiry Stage', 3200000, 'Facebook Page', 'Pleasantfields', 2, 2.1, 2),
    mk('Alyssa Tan', 'Cold', 'Inquiry Stage', 2500000, 'Organic', 'Kaia Homes', 15, 6.3, null),
    mk('Mark Anthony Cruz', 'Hot', 'Closed Sales', 3600000, 'Walk-in', 'Lancaster New City', 30, 4.0, null),
    mk('Bea Fernandez', 'Warm', 'Presentation Stage', 5200000, 'Website', 'Monte Royale', 11, 5.5, 0),
    mk('Dennis Aquino', 'Cold', 'Qualifying Stage', 2100000, 'Paid Ad', 'Southdale Villas', 20, 8.2, -3),
    mk('Trisha Mendoza', 'Warm', 'Inquiry Stage', 3000000, 'Facebook Page', 'Elisa Homes', 1, 0.6, 1, '', true),
    mk('Carlo Bautista', 'Hot', 'Qualifying Stage', 4100000, 'Referral', 'Sapphire Residences', 6, 1.0, 0),
    mk('Nina Alcantara', 'Cold', 'Closed Lost', 2700000, 'Organic', 'Pleasantfields', 40, 25, null),
    mk('Ramon Pascual', 'Warm', 'Site Tour', 3800000, 'Facebook Page', 'Lancaster New City', 14, 2.6, 3),
    mk('Joyce Manalo', 'Cold', 'Inquiry Stage', 1900000, 'Paid Ad', 'Kaia Homes', 4, 4.4, null),
    mk('Erwin Lacson', 'Warm', 'Qualifying Stage', 3300000, 'Walk-in', 'Elisa Homes', 8, 0.9, 4),
    mk('Pia Gonzales', 'Hot', 'Presentation Stage', 4800000, 'Website', 'Monte Royale', 5, 0.4, 1),
    mk('Gino Salvador', 'Warm', 'Inquiry Stage', 2900000, 'Paid Ad', 'Southdale Villas', 3, 1.8, 5),
    mk('Hazel Ocampo', 'Hot', 'Site Tour', 4400000, 'Referral', 'Lancaster New City', 10, 0.8, 2),
    mk('Ivan Rosales', 'Cold', 'Qualifying Stage', 2300000, 'Organic', 'Pleasantfields', 18, 9.1, null),
    mk('Lorna Pineda', 'Warm', 'Presentation Stage', 3700000, 'Facebook Page', 'Sapphire Residences', 13, 1.4, 6),
    mk('Mylene Cabrera', 'Cold', 'Inquiry Stage', 2000000, 'Website', 'Kaia Homes', 6, 5.2, null),
    mk('Nelson Padilla', 'Hot', 'Closed Sales', 4200000, 'Referral', 'Monte Royale', 35, 6.0, null),
    mk('Olive Marquez', 'Warm', 'Inquiry Stage', 3100000, 'Paid Ad', 'Elisa Homes', 2, 0.3, 1),
    mk('Quincy Dizon', 'Cold', 'Closed Lost', 2200000, 'Paid Ad', 'Southdale Villas', 28, 20, null),
    mk('Rhea Tolentino', 'Warm', 'Qualifying Stage', 3400000, 'Facebook Page', 'Pleasantfields', 9, 2.9, 3),
    mk('Samuel Ignacio', 'Hot', 'Presentation Stage', 5000000, 'Referral', 'Lancaster New City', 7, 0.5, 0)
  ];
  const poolNames = ['Leah Domingo', 'Kevin Ramos', 'Sheena Ocampo', 'Vince Hernandez', 'Mika Salazar', 'Ariel Castillo', 'Dana Soriano', 'Felix Abad'];
  const unassigned = poolNames.map((name, i) => ({
    id: 'U' + (900 + i), name, email: name.toLowerCase().replace(/[^a-z]/g, '') + '@example.com', phone: phone(40 + i),
    temperature: TEMPS[i % 3], stage: 'Inquiry Stage', budget: 2000000 + i * 350000, source: SOURCES[i % 4], project: PROJECTS[i % 5],
    agent: '', createdAt: at(i * 0.3), lastActivityAt: at(i * 0.3), followUpDate: '', notes: '', awaitingReply: false,
    activities: [{ id: 'AU' + i, type: 'System', text: 'Lead received, waiting for assignment', at: at(i * 0.3) }]
  }));
  const tasks = [
    { id: 'T1', type: 'Call', leadId: 'L1510', title: 'Confirm site tour attendance', date: todayISO(), time: '10:00', priority: 'High', done: false },
    { id: 'T2', type: 'Meeting', leadId: 'L1502', title: 'Price negotiation meeting', date: todayISO(), time: '14:00', priority: 'High', done: false },
    { id: 'T3', type: 'Task', leadId: '', title: 'Prepare Elisa Homes price sheet', date: todayISO(), time: '16:30', priority: 'Normal', done: false },
    { id: 'T4', type: 'Viewing', leadId: 'L1512', title: 'Property viewing, Lancaster New City', date: iso(now + DAY), time: '09:00', priority: 'Normal', done: false },
    { id: 'T5', type: 'Reminder', leadId: '', title: 'Team huddle', date: iso(now - DAY), time: '08:30', priority: 'Low', done: false },
    { id: 'T6', type: 'Message', leadId: 'L1514', title: 'Send financing options', date: iso(now + 2 * DAY), time: '11:00', priority: 'Normal', done: false }
  ];
  const agents = ['Mikheyla Mago', 'Erwin Baguioan', 'Leniza Pasion', 'Sheila Mae Fajutagana', 'Joane Barceta', 'Romeo Cobreta'].map(name => ({ name }));
  return { me: { name: 'Mikheyla Mago', email: 'mikheyla@example.com', role: 'Agent' }, leads, unassigned, unassignedCount: 799, tasks, agents };
}
