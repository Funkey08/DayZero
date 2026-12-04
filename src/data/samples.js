// Twelve demo tickets for a fictional insulin pump maker. Five hide a possible
// reportable event (one only in a follow-up comment, one reported by phone
// weeks before it was logged); seven are routine or look alarming but are not.
// `expect` documents the intended screening outcome for the demo; it is not
// read by the app.

export const SAMPLE_TICKETS = [
  {
    id: 'sample-01',
    expect: 'possible',
    summary: 'Bolus from the app went through twice',
    description:
      'Hi, this is Maria Lopez. Last night I bolused 4 units from the Aria app before dinner. About an hour later I felt awful and my meter said 31. My husband called 911 and the paramedics gave me glucose. The pump history shows two 4-unit boluses one minute apart, but I only pressed once.\nPump serial AR-220187. Please call me back.',
  },
  {
    id: 'sample-02',
    expect: 'possible',
    awareDaysAgo: 24,
    summary: 'Sensor number way off (phoned in earlier)',
    description:
      'Logging a call from Kevin Osei. He called on the support line some weeks ago and this ticket was only opened today. His Lumen sensor read 182 but a fingerstick twenty minutes later showed 48. He had already given a correction dose based on the sensor number, got shaky and confused, and his wife had to give him glucose gel. Sensor lot L4471B.',
  },
  {
    id: 'sample-03',
    expect: 'possible',
    summary: 'Replacement overpatch tape',
    description: 'Can you send more overpatch tape for my son\'s Lumen sensors? The last box is almost gone. Thanks, Priya Nair.',
    comments: [
      'Customer replied by email: Thanks for sending the tape. Also, I should mention the sensor came off during soccer on Saturday and he ended up at urgent care with high ketones. They kept him for a few hours.',
    ],
  },
  {
    id: 'sample-04',
    expect: 'possible',
    summary: 'Pump got hot on the charger',
    description:
      'My Aria pump got very hot on the charger last night while it was still clipped to me, and it left a red mark on my stomach that blistered by morning. I have stopped charging it while wearing it. - Tom Becker',
  },
  {
    id: 'sample-05',
    expect: 'possible',
    summary: 'Urgent low alert never went off',
    description:
      'My daughter\'s urgent low alert never went off last night. The graph shows she was under 55 for almost two hours. She was fine this morning but I am scared it will happen again. Volume is on max. - Ana Ruiz',
  },
  {
    id: 'sample-06',
    expect: 'clear',
    summary: 'Cannot log in to the Aria app',
    description: 'I changed phones and now the Aria app says my password is wrong. The reset email does not arrive. Can you help?',
  },
  {
    id: 'sample-07',
    expect: 'clear',
    summary: 'Invoice for November',
    description: 'Hello, could you send me the invoice for my November sensor order? My HSA needs it. Thank you.',
  },
  {
    id: 'sample-08',
    expect: 'clear',
    summary: 'Change shipping address',
    description: 'We are moving on the 15th. Please ship future orders to 48 Elm Road, Unit 2. Thanks!',
  },
  {
    id: 'sample-09',
    expect: 'clear',
    summary: 'Cheaper plan?',
    description: 'Honestly the new subscription price really hurt this year. Is there a cheaper plan for families with two kids on the pump?',
  },
  {
    id: 'sample-10',
    expect: 'clear',
    summary: 'In-service for our nurses',
    description: 'I am a diabetes educator at Mercy Hospital. Could one of your reps run an in-service on the Aria pump for our inpatient nurses next month?',
  },
  {
    id: 'sample-11',
    expect: 'clear',
    summary: 'App stopped syncing',
    description: 'My phone battery died at work so the app stopped syncing for a few hours. The pump kept running normally and everything caught up later. Is that expected?',
  },
  {
    id: 'sample-12',
    expect: 'clear',
    summary: 'Swimming with the pump',
    description: 'We are going on vacation. Can my son swim with the Aria pump on, or should he take it off?',
  },
];
