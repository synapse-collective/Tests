// Every channel, video, comment and caption here is made up for the demo.
(function () {
  const V = (window.V = window.V || {});

  const channel = (id, name, followers, color, scene, about, mark) =>
    ({ id, name, handle: id, followers, color, scene, about, mark });

  V.channels = Object.fromEntries([
    channel('alderandash', 'Alder & Ash', 412000, '#2f7d5c', 'peaks',
      'Two people, one van and a lot of early alarms. Mountain walks, camp cooking and slow mornings outside.',
      '<path d="M7 29 17 13l5 8 3-4 8 12z" fill="#ffe9b8"/><circle cx="29" cy="11" r="3" fill="#f2c14e"/>'),
    channel('norinook', 'Nori Nook', 1280000, '#c2410c', 'ramen',
      'Home cooking from a very small kitchen. Broths, noodles and things you can make on a weeknight.',
      '<path d="M8 21h24c0 7-5.400 11-12 11S8 28 8 21z" fill="#fff3dd"/><path d="M16 17c-2-3 2-4 0-7M24 17c-2-3 2-4 0-7" stroke="#fff3dd" stroke-width="2" fill="none" stroke-linecap="round"/>'),
    channel('orbitlab', 'Orbit Lab', 2150000, '#2b2f77', 'orbit',
      'Big space questions, answered with small drawings. New explainer every other week.',
      '<circle cx="20" cy="20" r="6" fill="#ffb020"/><ellipse cx="20" cy="20" rx="14" ry="6" fill="none" stroke="#c9e4ff" stroke-width="2" transform="rotate(-22 20 20)"/><circle cx="31" cy="14" r="2.500" fill="#fff"/>'),
    channel('lowtideradio', 'Low Tide Radio', 876000, '#1f5f8b', 'rain',
      'Long, quiet mixes for studying, reading and doing nothing in particular.',
      '<circle cx="20" cy="13" r="5" fill="#ffd9a0"/><path d="M6 23q3.500-5 7 0t7 0 7 0 7 0M6 30q3.500-5 7 0t7 0 7 0 7 0" fill="none" stroke="#bfe9ff" stroke-width="2.600" stroke-linecap="round"/>'),
    channel('kickflipclub', 'Kickflip Club', 298000, '#6d28d9', 'skate',
      'Learning to skate as adults. We film the falls too.',
      '<rect x="7" y="17" width="26" height="6" rx="3" fill="#ffe27a" transform="rotate(-18 20 20)"/><circle cx="14" cy="29" r="3" fill="#fff"/><circle cx="29" cy="24" r="3" fill="#fff"/>'),
    channel('clayday', 'Clay Day', 184000, '#9a4f2b', 'wheel',
      'A pottery studio above a bakery. Throwing, trimming, glazing and the occasional collapse.',
      '<path d="M16 8h8v5c5 3 7 7 7 11 0 5-4 8-11 8S9 29 9 24c0-4 2-8 7-11z" fill="#ffe3cf"/>'),
    channel('midnightcommit', 'Midnight Commit', 640000, '#17233f', 'desk',
      'Debugging stories and desk projects from a developer who should be asleep.',
      '<path d="m15 13-7 7 7 7M25 13l7 7-7 7" fill="none" stroke="#9be8ff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><circle cx="20" cy="20" r="2.500" fill="#ff5fa2"/>'),
    channel('halfcourt', 'Half Court', 531000, '#1d4e89', 'court',
      'Basketball practice, honest scoreboards and drills you can do alone.',
      '<circle cx="20" cy="20" r="12" fill="#ff8a3d"/><path d="M8 20h24M20 8v24M11.500 11.500c5 4 5 13 0 17M28.500 11.500c-5 4-5 13 0 17" fill="none" stroke="#2a1640" stroke-width="1.600"/>'),
    channel('paperharbor', 'Paper Harbor Piano', 957000, '#4338ca', 'keys',
      'Gentle piano lessons for people who think they started too late.',
      '<rect x="9" y="11" width="22" height="18" rx="2" fill="#f4f0ff"/><path d="M14.500 11v18M20 11v18M25.500 11v18" stroke="#2a214f"/><path d="M13 11h3v11h-3zM18.500 11h3v11h-3zM24 11h3v11h-3z" fill="#2a214f"/>'),
    channel('neonpostcards', 'Neon Postcards', 223000, '#be185d', 'city',
      'Cities, valleys and night rides, filmed without any talking over them.',
      '<path d="M8 31V18h7v13zm9 0V9h7v22zm9 0V15h6v16z" fill="#ffd6ec"/>'),
  ].map(c => [c.id, c]));

  V.categories = ['All', 'Live', 'Food', 'Outdoors', 'Music', 'Science', 'Tech', 'Sport', 'Travel', 'Calm', 'Craft'];

  const video = (id, ch, title, views, age, dur, scene, seed, cat, likes, comments, desc, extra) =>
    Object.assign({ id, ch, title, views, age, dur, scene, seed, cat, likes, comments, desc }, extra);

  const live = (id, ch, title, watching, scene, seed, cat, likes, desc) =>
    ({ id, ch, title, watching, scene, seed, cat, likes, desc, live: true, views: 0, age: 'live now', dur: 0, comments: 0, thumbAt: 40 });

  V.videos = [
    video('broth', 'norinook', 'I made ramen broth for 12 hours so you can do it in 3', 2400000, '2 days ago', 754, 'ramen', 7, 'Food', 96000, 4210,
      'What the extra nine hours actually change, and which steps you can skip on a weeknight.',
      { overlay: '12-hour broth', chapters: [[0, 'Bones and aromatics'], [95, 'The long simmer'], [410, 'Making the tare'], [600, 'Building the bowl']] }),
    video('sunrise', 'alderandash', 'Sunrise from the ridge was worth the 4am start', 881000, '1 week ago', 612, 'peaks', 3, 'Outdoors', 51000, 1320,
      'We walked up in the dark, made tea at the top and waited. No music over the last three minutes.',
      { chapters: [[0, 'Packing the night before'], [70, 'Walking by headtorch'], [330, 'First light'], [500, 'Breakfast on the ridge']] }),
    video('mars', 'orbitlab', 'Why a year on Mars is 687 days long', 1100000, '3 weeks ago', 498, 'orbit', 5, 'Science', 72000, 2980,
      'Distance from the Sun, orbital speed and Kepler’s third law, with drawings.',
      { chapters: [[0, 'The short answer'], [80, 'A longer path'], [220, 'A slower pace'], [390, 'Your Martian age']] }),
    video('rainy', 'lowtideradio', 'Rainy window and soft keys, one hour to study to', 5600000, '4 months ago', 3600, 'rain', 4, 'Calm', 140000, 8800,
      'One hour of rain on the glass and slow keys. The cat stays asleep throughout.', { thumbAt: 14 }),
    video('dropin', 'kickflipclub', 'First drop-in at 31: every fall, then the one that worked', 340000, '5 days ago', 431, 'skate', 2, 'Sport', 28000, 940,
      'Fourteen falls, two sets of pads and one landing.', { overlay: 'attempt 15' }),
    video('vase', 'clayday', 'Throwing a tall vase without it collapsing (mostly)', 207000, '2 weeks ago', 562, 'wheel', 6, 'Craft', 15000, 410,
      'Centring, pulling the wall and knowing when to stop touching it.',
      { chapters: [[0, 'Wedging'], [60, 'Centring'], [200, 'Pulling the wall'], [430, 'Shaping the neck']] }),
    video('tuesday', 'midnightcommit', 'The bug that only happened on Tuesdays', 1900000, '1 month ago', 905, 'desk', 8, 'Tech', 118000, 6400,
      'A scheduled report failed once a week for two months. The fix was one line.',
      { overlay: 'only Tuesdays?!', chapters: [[0, 'The first report'], [190, 'Reading the logs'], [560, 'The clue'], [800, 'One line']] }),
    video('freethrow', 'halfcourt', '100 free throws a day for 30 days', 765000, '6 days ago', 644, 'court', 9, 'Sport', 40000, 1500,
      'Day one was 41 out of 100. Here is what changed by day thirty.', { overlay: '41 → 72' }),
    video('firstsong', 'paperharbor', 'Play your first piano piece in 10 minutes', 3300000, '1 year ago', 614, 'keys', 2, 'Music', 190000, 7200,
      'No sheet music needed. Three notes in the right hand, then add the left.', { thumbAt: 61.3 }),
    video('lasttram', 'neonpostcards', 'Last tram home, a night ride across the city', 452000, '3 days ago', 1287, 'city', 11, 'Travel', 26000, 720,
      'Front seat, windows slightly fogged, end of the line.'),
    video('stew', 'alderandash', 'Camp stew on a very wet night', 128000, '1 day ago', 498, 'campfire', 4, 'Outdoors', 11000, 380,
      'Damp wood, one pot and the best thing we ate all week.'),
    video('slowtide', 'lowtideradio', 'Slow tide and warm synths, evening mix', 910000, '2 months ago', 2714, 'tide', 12, 'Calm', 37000, 1100,
      'Forty-five minutes of waves and unhurried chords.'),
    video('valley', 'neonpostcards', 'Floating over the patchwork valley at dawn', 221000, '1 week ago', 388, 'balloon', 13, 'Travel', 14000, 260,
      'A balloon flight from lift-off to a soft landing in a very surprised sheep field.'),
    video('jammyeggs', 'norinook', 'Jammy eggs every time with the six and a half minute rule', 4100000, '7 months ago', 268, 'ramen', 22, 'Food', 210000, 5300,
      'Straight from the fridge into boiling water, six and a half minutes, then ice.', { overlay: '6 min 30' }),
    video('desksetup', 'midnightcommit', 'I rebuilt my desk for less than a new keyboard', 388000, '4 days ago', 522, 'desk', 3, 'Tech', 21000, 890,
      'A second-hand monitor, a clamp lamp and a lot of cable ties.'),
    video('moonweight', 'orbitlab', 'What would you weigh on the Moon?', 2800000, '5 months ago', 372, 'orbit', 21, 'Science', 131000, 3900,
      'Mass stays put. Weight does not.'),
    video('nocturne', 'paperharbor', 'Midnight practice on a slightly out of tune upright', 15000, '8 hours ago', 734, 'keys', 9, 'Music', 2100, 96,
      'One take, mistakes included.', { thumbAt: 33.2 }),
    video('ollie', 'kickflipclub', 'How to ollie higher: the part everyone skips', 1500000, '9 months ago', 351, 'skate', 14, 'Sport', 64000, 2100,
      'It is the front foot. It is nearly always the front foot.'),
  ];

  V.videos.splice(4, 0, live('rainlive', 'lowtideradio', 'Rain on the window, all day and all night', 12400, 'rain', 17, 'Calm', 88000,
    'Always on. Leave it open while you work, read or fall asleep.'));
  V.videos.splice(9, 0, live('firelive', 'alderandash', 'Campfire until it burns out', 3100, 'campfire', 27, 'Outdoors', 9400,
    'We lit it at sunset and we are not going to bed first. Come and sit down.'));
  V.videos.splice(14, 0, live('citylive', 'neonpostcards', 'City skyline cam, tonight', 1850, 'city', 31, 'Travel', 6200,
    'One camera on one rooftop. Nothing happens, beautifully.'));

  const loop = (id, ch, caption, scene, seed, dur, likes, comments) =>
    ({ id, ch, title: caption, caption, scene, seed, dur, likes, comments, loop: true, thumbAt: dur * 0.4 });

  V.loops = [
    loop('egg', 'norinook', 'The peel that heals me', 'ramen', 31, 18, 84000, 612),
    loop('try47', 'kickflipclub', 'Landed it on try 47', 'skate', 12, 15, 212000, 1904),
    loop('saturn', 'orbitlab', 'Saturn would float in a big enough bath', 'orbit', 23, 22, 530000, 4100),
    loop('quiet', 'alderandash', '40 seconds of mountain quiet', 'peaks', 41, 40, 97000, 388),
    loop('purr', 'lowtideradio', 'Rain, approved by the cat', 'rain', 5, 30, 151000, 980),
    loop('four', 'paperharbor', 'Four chords, a hundred songs', 'keys', 2, 26, 302000, 2600),
    loop('swish', 'halfcourt', 'Nothing but net', 'court', 6, 12, 68000, 377),
    loop('centre', 'clayday', 'Centring clay, the calm part', 'wheel', 8, 20, 45000, 201),
    loop('works', 'midnightcommit', 'It works on my machine', 'desk', 19, 14, 188000, 1500),
    loop('puddles', 'neonpostcards', 'Neon after the rain', 'city', 17, 24, 39000, 144),
    loop('embers', 'alderandash', 'Campfire crackle, volume up', 'campfire', 13, 28, 72000, 260),
  ];

  V.captionLines = {
    ramen: ['Bones go in cold water. Always cold.', 'Skim the foam for the first half hour.', 'Keep it at a lazy simmer.', 'Kombu comes out before it boils.', 'Season the bowl, not the pot.'],
    peaks: ['Alarm at 4:10. Regret at 4:11.', 'Steeper than it looked on the map.', 'First light on the far ridge.', 'This is the bit we came for.', 'Flask of tea. Worth every step.'],
    orbit: ['Farther out means a longer path.', 'It also means a slower pace.', 'Put those together and the year stretches.', 'Kepler worked that out four centuries ago.'],
    rain: ['(soft rain)', '(slow keys)', '(rain picks up a little)', '(the cat stretches)'],
    tide: ['(waves)', '(warm chords)', '(a gull, far off)'],
    skate: ['Weight on the front foot. Trust it.', 'Fall number nine.', 'Knees, not back.', 'That one felt different.', 'Rolled away. New person.'],
    wheel: ['Centre the clay before anything else.', 'Wet hands, steady elbows.', 'Pull the wall up slowly.', 'If it wobbles, stop pulling.'],
    desk: ['The tests pass. On Monday.', 'So what is different about Tuesday?', 'The logs roll over at midnight.', 'A date format has opinions.', 'One line. The fix was one line.'],
    court: ['Same spot, same routine.', 'Elbow under the ball.', 'Follow through and hold it.', 'Count the misses too.'],
    keys: ['Right hand first.', 'Slow is smooth.', 'Now add the left hand.', 'You just played a piece.'],
    city: ['(tram bell)', 'Last tram, front seat.', 'The chip shop is still open.', 'End of the line.'],
    campfire: ['Wet wood, patient fire.', 'Onions first.', 'Lid on and wait.', 'Best thing we ate all week.'],
    balloon: ['Burner on, and up we go.', 'It is quieter up here than you think.', 'The fields look like a quilt.'],
  };

  const c = (name, text, likes, age) => ({ name, text, likes, age });
  V.commentPool = [
    c('Priya N.', 'Watched this twice. The second time just for the sounds.', 214, '1 day ago'),
    c('theo.walks', 'The pacing is so calm. More like this please.', 88, '2 days ago'),
    c('Sam Okafor', 'I paused halfway to try it myself. It actually worked.', 402, '3 days ago'),
    c('lunar_lil', 'Came for five minutes, stayed for the whole thing.', 57, '5 days ago'),
    c('Mateo R.', 'The little detail at the end made my day.', 35, '6 days ago'),
    c('Grace K.', 'Saving this for the weekend.', 19, '1 week ago'),
    c('nightowl', 'My feed finally got one right.', 1200, '1 week ago'),
    c('June', 'Could you do a longer version?', 12, '2 weeks ago'),
    c('Ade B.', 'Showed this to my dad and now he has opinions.', 143, '2 weeks ago'),
    c('rowan', 'No shouting, no jump cuts. Bless you.', 910, '3 weeks ago'),
  ];
  V.videoComments = {
    broth: [c('Hana', 'Did the 3-hour version tonight. My flat smells like a ramen shop and I regret nothing.', 3100, '1 day ago'), c('Marta', 'The part at 6:50 about the tare is what I was missing.', 1450, '1 day ago'), c('Dev P.', '“Season the bowl, not the pot” just changed how I cook.', 986, '1 day ago')],
    tuesday: [c('ops_oli', 'It is always the date format. Always.', 5400, '3 weeks ago'), c('Nadia', 'I have a bug that only happens when my manager is watching.', 2100, '2 weeks ago')],
    sunrise: [c('Elin', 'The moment the light hits the far ridge. Wow.', 640, '4 days ago')],
    mars: [c('Kofi', 'So I would be 14 on Mars. Great news.', 830, '2 weeks ago')],
    rainy: [c('exam_week', 'Hour three of looping this. The cat is my study partner now.', 4200, '1 month ago')],
    firstsong: [c('Beth', 'Learned it on my lunch break. My colleagues clapped.', 2700, '3 months ago')],
    dropin: [c('old_knees', 'Starting at 34 next week. This helped more than you know.', 512, '3 days ago')],
  };

  const post = (id, ch, text, age, likes, poll) => ({ id: `post-${id}`, ch, text, age, likes, poll });
  V.posts = [
    post('nori1', 'norinook', 'Filming on Thursday. What should go in the pot?', '5 hours ago', 8200, [['Miso with corn', 6100], ['Spicy sesame', 9400], ['Clear chicken', 3300]]),
    post('orbit1', 'orbitlab', 'Next explainer: pick the question you have always wanted answered.', '1 day ago', 15000, [['Why is space dark?', 21000], ['Do planets have a sound?', 12800], ['How big is a galaxy?', 9900]]),
    post('alder1', 'alderandash', 'The van passed its inspection. We are as surprised as you are.', '2 days ago', 6400),
    post('kick1', 'kickflipclub', 'Meet-up on Saturday morning. Beginners first, pads on, no filming unless you ask.', '3 days ago', 2100),
    post('clay1', 'clayday', 'The kiln is open and one bowl did not make it. Which glaze next?', '4 days ago', 1700, [['Sea green', 880], ['Speckled cream', 1240]]),
    post('commit1', 'midnightcommit', 'Be honest. When do you test?', '6 days ago', 11000, [['Before I push', 4200], ['After I push', 9800], ['When someone calls me', 13100]]),
    post('court1', 'halfcourt', 'Day 31. Still counting the misses.', '1 week ago', 3900),
    post('piano1', 'paperharbor', 'A reminder that ten slow minutes beat an hour of rushing.', '1 week ago', 7300),
    post('tide1', 'lowtideradio', 'The cat has been fed. The stream continues.', '1 week ago', 24000),
    post('neon1', 'neonpostcards', 'New rooftop, new camera, same quiet.', '2 weeks ago', 1200),
  ];

  V.chatNames = ['Ines', 'pocket_lint', 'Tomasz', 'slow_sunday', 'Amara', 'kettle_on', 'Yuki', 'Ben H.', 'moth.club', 'Carla', 'number_nine', 'Olu', 'fernweh', 'Dina', 'softbackpack'];
  V.chatLines = {
    any: ['hello from a very late lunch', 'just joined, what did I miss?', 'this is my whole evening now', 'hi everyone', 'first time here, staying', 'volume up, lights off', 'good night from here', 'who else has this on a second screen?', 'back again', 'so calm'],
    rain: ['the cat moved!!', 'it is raining here too, double rain', 'finished my essay to this', 'which window is this, I want to live there', 'cat update: asleep', 'this fixed my headache'],
    campfire: ['put another log on', 'I can almost smell it', 'who brought the marshmallows', 'that pop made me jump', 'stars look great tonight', 'someone save me a seat'],
    city: ['someone is still up on the ninth floor', 'spotted the tram', 'that window has been on for hours', 'the lights look like a tiny circuit board', 'I used to live near here', 'waiting for the last tram'],
  };
})();
