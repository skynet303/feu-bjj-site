/*
 * Technique library - every exercise from the InFighting 4-week plan plus the
 * extra drills from Ritchie Yip's "Ultimate Guide To BJJ Solo Drills".
 * Text follows the original articles (light typo fixes); cues are short
 * on-screen coaching points taken from that text.
 *
 * clips  : Giphy ids (js/data/media.js) or "local:<name>" imported clips
 *          (js/data/media-local.js). Drills with several takes keep them all -
 *          the player switches angle part-way through the interval.
 * source : original workout(s) / guide the exercise came from.
 */
window.BJJ = window.BJJ || {};

window.BJJ.sources = {
  plan: {
    title: '4 Week BJJ At Home Workout Plan',
    author: 'Ritchie Yip · InFighting Training Centers',
    url: 'https://www.infighting.ca/4-week-bjj-at-home-workout-plan/',
  },
  solo: {
    title: 'The Ultimate Guide To BJJ Solo Drills',
    author: 'Ritchie Yip · via Grapplearts',
    url: 'https://www.grapplearts.com/the-ultimate-guide-to-bjj-solo-drills/',
  },
};

window.BJJ.categories = {
  guard:       { label: 'Guard Work',        color: '#f59e0b' },
  passing:     { label: 'Guard Passing',     color: '#fb7185' },
  submissions: { label: 'Submissions',       color: '#a78bfa' },
  takedowns:   { label: 'Takedowns',         color: '#38bdf8' },
  escapes:     { label: 'Escapes & Bridges', color: '#34d399' },
  movement:    { label: 'Rolls, Falls & Standups', color: '#f472b6' },
};

window.BJJ.exercises = [
  // ---------------------------------------------------------------- Week 1
  {
    id: 'rock-and-kick', name: 'Rock And Kick', category: 'guard',
    clips: ['KwfepF353iEfTaPCuF'], source: ['Workout #1'],
    text: 'The Rock And Kick is a fundamental movement in Jiu Jitsu that helps you understand how you would drive your legs up to the sky to set up your guard attacks like the triangle choke, omoplata, or arm bar.',
    cues: ['Rock back and drive both legs up to the sky', 'Use the momentum to lift your hips', 'Sets up triangle, omoplata & arm bar'],
  },
  {
    id: 'backward-shoulder-roll', name: 'Backward Shoulder Roll', category: 'movement',
    clips: ['pHiAnnTlXiC1rWEmpx'], source: ['Workout #1'],
    text: 'This is a critical movement in Jiu Jitsu. BJJ training is often called "Rolling"; being able to turn yourself into a ball, keep your elbows and your knees together, and create momentum is key to doing Jiu Jitsu.',
    cues: ['Turn yourself into a ball', 'Elbows and knees together', 'Roll over the shoulder - create momentum'],
  },
  {
    id: 'shoulder-shuffle', name: 'Shoulder Shuffle', category: 'guard',
    clips: ['g8UHqkO6RCQB8WKCah'], source: ['Workout #1'],
    text: 'In BJJ, you have to learn how to walk all over again. Moving on your back is completely strange. One simple way to start learning how to move on your back is with the shoulder shuffle. Always try and keep your hip off the floor with this movement.',
    cues: ['"Walk" on your shoulders', 'Keep your hips off the floor', 'Learn to move on your back'],
  },
  {
    id: 'the-short-knee-cut', name: 'The Short Knee Cut', category: 'passing',
    clips: ['e8t3kyOY8pfUGSB5gb'], source: ['Workout #1'],
    text: 'The knee cut guard pass is the most common guard pass in BJJ. Here\u2019s an exercise to help you understand how to turn your hips so you can execute the knee cut.',
    cues: ['Turn your hips to drive the knee through', 'Short, controlled reps', 'Foundation of the #1 guard pass'],
  },

  // ---------------------------------------------------------------- Week 1 (Wed)
  {
    id: 'kicking-up', name: 'Kicking Up', category: 'guard',
    clips: ['6NYUybDSM9jDYrXOic'], source: ['Workout #2'],
    text: 'Isolating your upper body and being able to drive your legs up to the sky is critical for attacking from your guard. As you do these kick ups, try to keep your head still!',
    cues: ['Keep your head still', 'Drive your legs up to the sky', 'Isolate the upper body'],
  },
  {
    id: 'the-knee-cut', name: 'The Knee Cut', category: 'passing',
    clips: ['i9HnwJhqe6rcznUmQ5'], source: ['Workout #2'],
    text: 'Here is the full movement of the knee cut. This is also known as a sit-out in wrestling. Basically, you kick across - your right foot goes to where your left hand was - then come back and switch sides.',
    cues: ['Kick across: right foot to where your left hand was', 'Same movement as a wrestling sit-out', 'Switch sides every rep'],
  },
  {
    id: 'the-bear-crawl', name: 'The Bear Crawl', category: 'passing',
    clips: ['KkpQQLab5FFhEXpTY9'], source: ['Workout #2'],
    text: 'The bear crawl is an exercise to help you develop speed and agility as you pass guard. Be sure to stay on your toes and focus on keeping your feet fast!',
    cues: ['Stay on your toes', 'Fast feet', 'Speed & agility for passing'],
  },
  {
    id: 'step-up-from-kneeling', name: 'Step Up From Kneeling', category: 'passing',
    clips: ['UlybUdEFNltTrOpxUB'], source: ['Workout #2'],
    text: 'Popping one foot up is a critical part of passing someone\u2019s closed guard. Focus on keeping your back straight. And try to maintain a steady rhythm.',
    cues: ['Pop one foot up', 'Keep your back straight', 'Steady rhythm'],
  },

  // ---------------------------------------------------------------- Week 1 (Fri)
  {
    id: '180-rock', name: '180 Rock', category: 'guard',
    clips: ['iTkQLlLSUKDdlOqUSy'], source: ['Workout #3'],
    text: 'As your partner attempts to pass your guard, you\u2019ll need to change the angle of your hips so your guard always points towards them. The 180 rock will allow you to change directions quickly when you\u2019re on your back.',
    cues: ['Rock back and spin your hips 180\u00b0', 'Keep your guard pointed at your partner', 'Change direction fast'],
  },
  {
    id: 'quick-knee-cut', name: 'Quick Knee Cut', category: 'passing',
    clips: ['OB0odNrnhytasAp62B'], source: ['Workout #3'],
    text: 'The knee cut is the most popular guard pass on the planet. It is typically done with speed and suddenness. Here\u2019s the knee cut drill again; only this time, try to do it as fast as you can!',
    cues: ['Same knee cut - as fast as you can', 'Speed and suddenness', 'Stay light on your hands'],
  },
  {
    id: 'technical-standup-left', name: 'Technical Standup (Left Hand Forward)', category: 'movement',
    clips: ['GaqqN9rFuMROpzAxYL'], source: ['Workout #3'],
    text: 'The technical standup is the most important technique in BJJ. Being able to stand up from your back safely and effectively is the most critical part of Jiu Jitsu. Focus on keeping your back straight throughout this entire movement.',
    cues: ['Post a hand, lift your hips, swing the leg through', 'Back straight the entire time', 'Finish with your left hand forward'],
  },
  {
    id: 'technical-standup-right', name: 'Technical Standup (Right Hand Forward)', category: 'movement',
    clips: ['3DOlUZEZMrbS6260aC'], source: ['Workout #3'],
    text: 'It\u2019s imperative that you can do the technical standup on both sides. Like before, focus on keeping your back straight.',
    cues: ['Same standup - other side', 'Back straight the entire time', 'Finish with your right hand forward'],
  },

  // ---------------------------------------------------------------- Week 2
  {
    id: 'rocking-s-sit', name: 'Rocking S Sit', category: 'guard',
    clips: ['bNtwDYaayzQYRK16HJ'], source: ['Workout #4'],
    text: 'The S sit mimics the action of an omoplata shoulder lock. Plus, it\u2019s also a great dynamic stretch for your glutes!',
    cues: ['Mimics the omoplata shoulder lock', 'Rock with control', 'Dynamic glute stretch'],
  },
  {
    id: 'knee-cut-follow-through', name: 'Knee Cut With A Follow Through', category: 'passing',
    clips: ['FrIgR8kibMOQVeaYFQ'], source: ['Workout #4'],
    text: 'Here\u2019s a more advanced version of the knee cut. Kick across with your left leg and then kick over with your right leg. This mimics completing a guard pass and then solidifying cross side.',
    cues: ['Kick across with your left leg', 'Then kick over with your right', 'Finish like you\u2019re settling into cross side'],
  },
  {
    id: 'the-sprawl', name: 'The Sprawl', category: 'takedowns',
    clips: ['yf0LgJPK5OZy5txLJ1', 'xL2UHigQfqdov617Pe', 'local:the-sprawl-alt'], source: ['Workout #4', 'Workout #5'],
    text: 'The sprawl is an effective defense to a double leg takedown. As well, it\u2019s a great way to get your heart and lungs pumping! This is a grappling staple.',
    cues: ['Shoot your legs back, hips down', 'Defends the double leg takedown', 'Get your heart and lungs pumping'],
  },
  {
    id: 'alternating-technical-standups', name: 'Alternating Technical Standups', category: 'movement',
    clips: ['5pshb146g2SofEUkUJ'], source: ['Workout #4'],
    text: 'Here\u2019s the technical standup again; only this time, you\u2019ll alternate your right hand forward and your left hand forward.',
    cues: ['Alternate sides every rep', 'Right hand forward, then left', 'Back straight throughout'],
  },
  {
    id: 'alternating-s-sit', name: 'Alternating S Sit', category: 'guard',
    clips: ['FxlR3fkb3eF7XEi0bN'], source: ['Workout #5'],
    text: 'Maintaining balance and building core strength is critical to Jiu Jitsu. The Alternating S Sit builds both these things while raising the coordination in your legs.',
    cues: ['Switch sides with control', 'Balance + core strength', 'Coordinate your legs'],
  },
  {
    id: 'monkey-shuffle', name: 'Monkey Shuffle', category: 'passing',
    clips: ['BxQU8biRrAl5c7DriI'], source: ['Workout #5'],
    text: 'The monkey shuffle is to help you with your guard passing. You want to be able to switch from side to side as you try to go around your partner\u2019s guard.',
    cues: ['Switch side to side quickly', 'Hands low, hips low', 'Go around your partner\u2019s guard'],
  },
  {
    id: 'triangle-choke', name: 'The Triangle Choke', category: 'submissions',
    clips: ['wnKqZuC3Ad33Jv0kW7', 'EQgeFGtbNEBeL6kl2Z'], source: ['Workout #5', 'Workout #7'],
    text: 'The triangle choke is one of the most powerful submissions from your guard. Kick both legs up to the sky. As your legs come down, bring your foot behind your knee. Coordinating your legs and driving your hips up to the sky is critical for Jiu Jitsu.',
    cues: ['Kick both legs up to the sky', 'As they come down, lock your foot behind your knee', 'Drive your hips up'],
  },
  {
    id: 'rope-pull', name: 'Rope Pull', category: 'guard',
    clips: ['MJ3moOqRnKfUsUkCOw'], source: ['Workout #6'],
    text: 'The Rope Pull mimics your attacks from Butterfly Guard. Imagine yourself hitting an Arm Drag, or attacking with a Seated Single Leg, when you\u2019re doing your Rope Pulls.',
    cues: ['Pull hand over hand toward you', 'Think arm drag or seated single leg', 'Flows straight into Push The Wall'],
    pairWith: 'push-the-wall',
  },
  {
    id: 'push-the-wall', name: 'Push The Wall', category: 'guard',
    clips: ['Ph7dHi9ELWLSPQVaI0'], source: ['Workout #6'],
    text: 'By Pushing The Wall, you\u2019re defending a Guard Pass. Or maybe you\u2019re creating space from an attempted takedown. Combine the rope pull with the wall push for a 2 minute round!',
    cues: ['Push away to frame and create space', 'Defends guard passes & takedowns', 'Rope Pull + Push The Wall = 2-minute combo'],
  },
  {
    id: 'long-step', name: 'Long Step', category: 'passing',
    clips: ['fnts6lR8jyKygmY8ur'], source: ['Workout #6'],
    text: 'The long step guard pass is a dynamic way to pass the guard. Imagine having control of your partner\u2019s neck as you step back to complete the guard pass.',
    cues: ['Step the leg long and far back', 'Imagine controlling your partner\u2019s neck', 'Dynamic - stay low'],
  },
  {
    id: 'standing-up-from-kneeling', name: 'Standing Up From Kneeling', category: 'passing',
    clips: ['tk6XxoK317ErUYX1WF', 'local:standing-up-from-kneeling-alt'], source: ['Workout #6'],
    text: 'One of the most practical ways to pass the closed guard is to stand up. Practice this maneuver by starting off on your knees and popping up on your feet.',
    cues: ['Start on both knees', 'Pop up onto your feet', 'Back straight, posture tall'],
  },

  // ---------------------------------------------------------------- Week 3
  {
    id: 'bridging', name: 'Bridging', category: 'escapes',
    clips: ['Ye69qYDaAvFbla7uyd'], source: ['Workout #7', 'Workout #9'],
    text: 'Bridging is the basis for developing power when you\u2019re on your back. Slam your toes into the floor, drive your hips up to the sky, and bring your eyes to the mat. Be sure to work both your right side and your left side!',
    cues: ['Slam your toes into the floor', 'Drive your hips up to the sky', 'Eyes to the mat - work both sides'],
  },
  {
    id: 'crab-walk', name: 'Crab Walk', category: 'movement',
    clips: ['wwc4awaSI3FyKJpHuR'], source: ['Workout #7'],
    text: 'Basically an upside down bear crawl. Keep your hips off the floor as you walk forward and back on your heels and hands.',
    cues: ['Upside-down bear crawl', 'Hips off the floor', 'Walk forward and back on heels and hands'],
  },
  {
    id: 'donkey-kick', name: 'Donkey Kick', category: 'passing',
    clips: ['ib9sHT6FQ7rwgS3y49'], source: ['Workout #7'],
    text: 'The donkey kick is an explosive movement that simulates how you would jump over your partner\u2019s guard.',
    cues: ['Hands down, kick your heels up', 'Explosive!', 'Simulates jumping over the guard'],
  },
  {
    id: 'one-legged-bridge-left', name: 'One Legged Bridge (Left)', category: 'escapes',
    clips: ['1bVDrNKxzzqLn7KkYI'], source: ['Workout #8'],
    text: 'Having an explosive, sudden Bridge in Jiu Jitsu will help you get out of some sticky situations. Try with just your left foot as you bridge into your right shoulder.',
    cues: ['Left foot only on the floor', 'Bridge into your right shoulder', 'Explosive and sudden'],
  },
  {
    id: 'one-legged-bridge-right', name: 'One Legged Bridge (Right)', category: 'escapes',
    clips: ['qKihW2c7gMtnhuNpPn'], source: ['Workout #8'],
    text: 'Same as before, now only with the right foot. Be sure to focus on bringing your hips up to the sky as you look to the left!',
    cues: ['Right foot only on the floor', 'Hips up to the sky', 'Look to the left'],
  },
  {
    id: 'leg-circles-right', name: 'Leg Circles (Right)', category: 'guard',
    clips: ['Miv3htEcHfmTrOWa19'], source: ['Workout #8'],
    text: 'Leg circles help you retain your guard as well as set up attacks from spider guard. Try to imagine that you\u2019re drawing a big circle with your big toe. And be sure to go clockwise and counter clockwise.',
    cues: ['Draw a big circle with your big toe', 'Clockwise, then counter-clockwise', 'Guard retention & spider guard'],
  },
  {
    id: 'leg-circles-left', name: 'Leg Circles (Left)', category: 'guard',
    clips: ['DtsxTv4mrTad1uAgoy'], source: ['Workout #8'],
    text: 'Same as before, only with your left leg now. For added difficulty, try to keep your hip off the floor the entire time.',
    cues: ['Left leg now - big circles', 'Both directions', 'Harder: keep your hip off the floor'],
  },
  {
    id: 'double-leg-takedown', name: 'Double Leg Takedown', category: 'takedowns',
    clips: ['mk7dRDKFsN2X9n6CoX'], source: ['Workout #9'],
    text: 'The double leg takedown is a primary takedown in wrestling and a critical technique in Jiu Jitsu. Starting in a low stance, drop your left knee to the ground, walk forward with your right leg, and then drive up! For added complexity, try doing this with your left leg forward, and then with your right leg forward.',
    cues: ['Start in a low stance', 'Drop your left knee, walk the right leg forward', 'Drive up! Then switch lead legs'],
  },
  {
    id: 'forward-shoulder-rolls', name: 'Forward Shoulder Rolls', category: 'movement',
    clips: ['l7FaeehOje0z6N1s1V'], source: ['Workout #9'],
    text: 'Previously, we looked at the Backward Shoulder Roll. This is the exact same except you\u2019re going forwards. Keep your body like a ball, tuck your chin and keep your head off the mat. Try rolling over both your right shoulder and your left shoulder!',
    cues: ['Body like a ball, chin tucked', 'Keep your head off the mat', 'Roll over both shoulders'],
  },
  {
    id: 'ski-slopes', name: 'Ski Slopes', category: 'passing',
    clips: ['C9DZaLrp0N4JK2TrI5'], source: ['Workout #9'],
    text: 'Ski Slopes will help you develop the agility you need to switch directions quickly when you\u2019re Passing Guard.',
    cues: ['Hands down, hop your feet side to side', 'Switch directions quickly', 'Agility for passing'],
  },

  // ---------------------------------------------------------------- Week 4
  {
    id: '180-triangle-choke', name: '180 Triangle Choke', category: 'submissions',
    clips: ['E3TEe4yfNXUeki07I3', 'local:180-triangle-choke-alt'], source: ['Workout #10'],
    text: 'Before, we looked at a simple Triangle Choke drill. Progressively, try the Triangle Choke drill with a 180 degree turn. The 180 turn will mimic the angle you\u2019ll need to achieve when you hit the Triangle Choke in class.',
    cues: ['Triangle drill + a 180\u00b0 turn', 'Kick up, lock foot behind knee', 'Mimics the finishing angle'],
  },
  {
    id: 'bridge-and-turn', name: 'Bridge And Turn', category: 'escapes',
    clips: ['002zPQpVVhsaodOe9n'], source: ['Workout #10'],
    text: 'The bridge and turn mimics how you would escape from bottom cross side to go to all fours. Be sure to do this on both your right side and your left side.',
    cues: ['Bridge, then turn to all fours', 'Escape from bottom cross side', 'Both sides'],
  },
  {
    id: 'sumo-step', name: 'Sumo Step', category: 'takedowns',
    clips: ['AkmPddTETaEI5IwGsS'], source: ['Workout #10'],
    text: 'Having strong legs is imperative for grappling. Whether you\u2019re passing guard or you\u2019re attempting a takedown, having strong legs will always be an asset. Keep your back straight, your hips low, and your feet always moving.',
    cues: ['Back straight, hips low', 'Feet always moving', 'Leg strength for passing & takedowns'],
  },
  {
    id: 'egg-beaters', name: 'Egg Beaters', category: 'guard',
    clips: ['5iIzufrfqAteYiPUOg'], source: ['Workout #10'],
    text: 'Earlier, we had you do leg circles. Egg beaters are simply the next progression! You\u2019re doing leg circles with both legs simultaneously. Focus on moving your hips side to side!',
    cues: ['Leg circles with both legs at once', 'Move your hips side to side', 'Keep it smooth'],
  },
  {
    id: 'shrimping-right', name: 'Shrimping (Right Side)', category: 'escapes',
    clips: ['6YxYbFS02nbQB3mxes'], source: ['Workout #11'],
    text: 'Similar to footwork for Boxing, Shrimping is just footwork when you\u2019re on your back. You\u2019ll use Shrimping to maintain the distance between you and your partner. Shrimping is a critical skill for Jiu Jitsu and should be practiced every class. Go two times forward; and then, two times back.',
    cues: ['Two shrimps forward, two back', 'Footwork on your back - keep distance', 'Elbow and knee together'],
  },
  {
    id: 'shrimping-left', name: 'Shrimping (Left Side)', category: 'escapes',
    clips: ['oKK7DAaew17ZuExJoh'], source: ['Workout #11'],
    text: 'Just as before, only now on your left side. Do your best to keep your left elbow and left knee together.',
    cues: ['Now on your left side', 'Left elbow and left knee together', 'Two forward, two back'],
  },
  {
    id: 'seated-break-fall', name: 'Seated Break Fall', category: 'movement',
    clips: ['9VPySWKO3RlpGog4d3'], source: ['Workout #11'],
    text: 'It\u2019s important to learn how to fall safely in Judo, wrestling, and Jiu Jitsu. The first phase of this is to start in a seated position and hit the mat with your hand as you rock backwards.',
    cues: ['Start seated', 'Rock back and slap the mat with your hand', 'Chin tucked'],
  },
  {
    id: 'sprawl-double-leg-combo', name: 'Sprawl Into Double Leg Combo', category: 'takedowns',
    clips: ['40KAe6mqj9HRs0Ay5L'], source: ['Workout #11', 'Workout #12'],
    text: 'Here we\u2019re combining a defensive move with an offensive move. Immediately after hitting your sprawl, drive your left knee to the ground to drive up for your double leg takedown. It\u2019s a foundational movement for grappling!',
    cues: ['Sprawl first', 'Immediately drop your left knee', 'Drive up into the double leg'],
  },
  {
    id: 'stationary-shrimp-left', name: 'Stationary Shrimp One Foot (Left)', category: 'escapes',
    clips: ['zbojXqoYKYeQPcm9HR'], source: ['Workout #12'],
    text: 'The key in Stationary Shrimping is to keep your knees close to your chest. Make this harder by keeping your hip off the ground. Most importantly, focus on keeping your elbow and knee together - as the left foot is on the ground, keep your right elbow and right knee connected.',
    cues: ['Left foot on the ground', 'Knees close to your chest', 'Right elbow glued to right knee'],
  },
  {
    id: 'stationary-shrimp-right', name: 'Stationary Shrimp One Foot (Right)', category: 'escapes',
    clips: ['VZtl6ziri0r94BcMLg'], source: ['Workout #12'],
    text: 'Now try with just your right foot on the ground! Do your best to keep your left elbow and left knee together. For further complexity, try to have your hip off the ground the entire time!',
    cues: ['Right foot on the ground', 'Left elbow glued to left knee', 'Harder: hip off the ground the whole time'],
  },
  {
    id: 'breakfall-from-feet', name: 'Breakfall From Your Feet', category: 'movement',
    clips: ['CJS7pLqjPkEvmv8dXG'], source: ['Workout #12'],
    text: 'Here\u2019s the next progression in learning how to fall safely. Now start on your feet in a low stance.',
    cues: ['Start on your feet in a low stance', 'Sit back and slap the mat', 'Chin tucked, head off the mat'],
  },

  // ---------------------------------------------------------------- Solo Drills guide (imported from _hunt/)
  {
    id: 'the-gyro', name: 'The Gyro', category: 'guard',
    clips: ['local:the-gyro'], source: ['Solo Drills Guide'],
    text: 'The Gyro looks simple but it\u2019s not easy. It takes a fair degree of core strength and coordination to do. However, the Gyro is great for building up your Closed Guard skills.',
    cues: ['Rock back, legs up, pivot around', 'Core tight - harder than it looks', 'Builds your closed guard'],
  },
  {
    id: 'the-granby', name: 'The Granby', category: 'movement',
    clips: ['local:the-granby'], source: ['Solo Drills Guide'],
    text: 'Think of the Granby like a cartwheel; but, instead of going over your hands, you\u2019ll be going over your shoulders. The Granby is a great way to retain your Guard, as well as defending takedowns and back takes.',
    cues: ['A cartwheel over your shoulders, not your hands', 'Keep your head off the mat', 'Guard retention + back-take defence'],
  },
  {
    id: 'explosive-bridge', name: 'Explosive Bridge', category: 'escapes',
    clips: ['local:explosive-bridge'], source: ['Solo Drills Guide'],
    text: 'Similar to Bridging; however, the Explosive Bridge has you start with your feet off the ground and slam into the floor emphatically. Having an explosive, sudden Bridge in Jiu Jitsu will help you get out of some sticky situations.',
    cues: ['Start with your feet off the ground', 'Slam your feet down and bridge hard', 'Sudden power gets you out of trouble'],
  },
  {
    id: 'shrimping-one-foot', name: 'Shrimping On One Foot', category: 'escapes',
    clips: ['local:shrimping-on-one-foot'], source: ['Solo Drills Guide'],
    text: 'Typically, when you\u2019re rolling with your partner, you\u2019ll be Shrimping with one foot. The other foot is used as a frame to keep your partner from smashing you.',
    cues: ['Push off one foot only', 'Other leg up as a frame', 'Hips out, elbow to knee'],
  },
  {
    id: 'shrimping-alternate-foot', name: 'Shrimping Alternate Foot', category: 'escapes',
    clips: ['local:shrimping-alternate-foot'], source: ['Solo Drills Guide'],
    text: 'Be sure to practice Shrimping with your left foot when you\u2019re on your right shoulder. Being able to fight with both feet is critical for Jiu Jitsu.',
    cues: ['On your right shoulder, push with your left foot', 'Then switch sides', 'Fight with both feet'],
  },
  {
    id: 'double-triangle-choke', name: 'Double Triangle Choke', category: 'submissions',
    clips: ['local:double-triangle-choke'], source: ['Solo Drills Guide'],
    text: 'Double up on your Triangle Choke drill. Hit the Triangle Choke on the right side and the left side in one elevation of your hips. This drill builds coordination and speed for your Triangle Choke.',
    cues: ['One hip lift, two triangles', 'Lock the right side, then the left', 'Speed + coordination'],
  },
  {
    id: 'single-side-knee-cut', name: 'Single Side Knee Cut', category: 'passing',
    clips: ['local:single-side-knee-cut'], source: ['Solo Drills Guide'],
    text: 'Further to our Knee Cut series of drills, here we\u2019ve isolated just one leg. This one\u2019s a real barn burner and gets your heart pumping in no time!',
    cues: ['Knee cut with one leg only', 'Drive the knee through, return, repeat', 'A real barn burner - keep the pace'],
  },
  {
    id: 'standing-knee-cut', name: 'Standing Knee Cut', category: 'passing',
    clips: ['local:standing-knee-cut'], source: ['Solo Drills Guide'],
    text: 'The last of the Knee Cut series: the Knee Cut from standing. This simulates a fast, opportunistic style of Guard Passing from any Open Guard scenario.',
    cues: ['Start standing', 'Drop straight into the knee cut', 'Fast and opportunistic'],
  },
  {
    id: 'pepper-mill', name: 'Pepper Mill', category: 'passing',
    clips: ['local:pepper-mill'], source: ['Solo Drills Guide'],
    text: 'The Pepper Mill simulates running around someone\u2019s Guard. It also simulates taking someone\u2019s Back as your partner turtles to defend the Guard Pass.',
    cues: ['Hands planted, run your feet around', 'Like running around the guard', 'Also trains taking the back'],
  },
  {
    id: 'pepper-mill-elbow', name: 'Pepper Mill On Your Elbow', category: 'passing',
    clips: ['local:pepper-mill-on-elbow'], source: ['Solo Drills Guide'],
    text: 'A slightly harder variation of the Pepper Mill drill. Keep in mind that you need to have your hips up for the movement to be effective.',
    cues: ['Base on your elbow', 'Hips up the whole time', 'Harder than the hand version'],
  },
  {
    id: 'pepper-mill-shoulder', name: 'Pepper Mill On Your Shoulder', category: 'passing',
    clips: ['local:pepper-mill-on-shoulder'], source: ['Solo Drills Guide'],
    text: 'Now try the Pepper Mill on your shoulder. This is the most difficult variation of the drill. Be sure to keep your hips up as high as you can during this movement.',
    cues: ['Base on your shoulder', 'Hips as high as you can', 'The hardest pepper mill'],
  },
  {
    id: 'scorpion-kick', name: 'Scorpion Kick', category: 'passing',
    clips: ['local:scorpion-kick'], source: ['Solo Drills Guide'],
    text: 'The Scorpion Kick helps you understand how to generate power with your lower body when you\u2019re on your hands. It\u2019s a fundamental movement for passing the Butterfly Guard or hitting the Folding Pass.',
    cues: ['Hands down, kick a leg up and over', 'Power comes from your hips', 'Butterfly guard & folding pass'],
  },
  {
    id: 'spiderman-pushups', name: 'Spiderman Pushups', category: 'passing',
    clips: ['local:spiderman-pushups'], source: ['Solo Drills Guide'],
    text: 'When you\u2019re Guard Passing, you need to get up and over your partner\u2019s Guard in a quick and explosive manner. Spiderman pushups develop the athleticism you need to move quickly.',
    cues: ['Stay low, knee toward your elbow', 'Alternate sides as you move', 'Quick and explosive'],
  },
  {
    id: 'inch-worm', name: 'Inch Worm', category: 'passing',
    clips: ['local:inch-worm'], source: ['Solo Drills Guide'],
    text: 'The Inch Worm is more a bodyweight exercise than a drill that mimics Guard Passing. Nevertheless, for many Guard Passes like the Body Lock Pass, you need to keep your hips low while pulling with your arms.',
    cues: ['Hips low', 'Pull yourself along with your arms', 'Strength for the body lock pass'],
  },
  {
    id: 'army-crawl', name: 'Army Crawl', category: 'passing',
    clips: ['local:army-crawl'], source: ['Solo Drills Guide'],
    text: 'Guard Passes like the Folding Pass require you to keep your hips as low as possible while still driving forward. The Army Crawl teaches you to move forward while staying glued to the floor.',
    cues: ['Stay glued to the floor', 'Drive forward with elbows and knees', 'Hips as low as possible'],
  },
  {
    id: 'walrus-walk', name: 'The Walrus Walk', category: 'takedowns',
    clips: ['local:walrus-walk'], source: ['Solo Drills Guide'],
    text: 'The Walrus Walk simulates a Sprawl as a defense to the Double Leg Takedown. The Sprawl can be difficult to learn because you need to fall instantly so your hips are lower than your head - the Walrus Walk builds that instinct first.',
    cues: ['Hips low - lower than your head', 'Walk on your hands, drag your legs', 'Builds the sprawl instinct'],
  },
  {
    id: 'single-foot-hop', name: 'Single Foot Hop', category: 'takedowns',
    clips: ['local:single-foot-hop'], source: ['Solo Drills Guide'],
    text: 'Balancing on one foot is a critically important skill for defending takedowns. If your partner wins control of one of your legs, it doesn\u2019t mean they\u2019ll also win the Takedown. Work on your balance and your Takedown defense will skyrocket!',
    cues: ['Hop on one foot, posture tall', 'Stay balanced', 'Switch feet halfway through'],
  },
  {
    id: 'seated-breakfall-hands-feet', name: 'Seated Breakfall (Hands And Feet)', category: 'movement',
    clips: ['local:seated-breakfall-hands-and-feet'], source: ['Solo Drills Guide'],
    text: 'As you breakfall, you want as much surface area to hit the mat as possible so you don\u2019t hurt your hip, shoulder or elbow. Hit the mat with both your hand and your foot to spread out as much of the impact as possible.',
    cues: ['Rock back from seated', 'Slap with your hand AND foot', 'Spread the impact, chin tucked'],
  },
];

window.BJJ.exerciseById = Object.fromEntries(window.BJJ.exercises.map((e) => [e.id, e]));
