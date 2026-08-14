export class DataConstant {
  // Full Student Profile
  static FULL_STUDENT_PROFILE_SELECT = {
    student_id: true,
    student_full_name: true,
    student_email: true,
    student_date_of_birth: true,
    student_gender: true,
    profile_picture: true,
    student_father_name: true,
    student_mother_name: true,
    contact_primary_number: true,
    contact_secondary_number: true,
    contact_email: true,
    contact_address: true,
    cityinfo: {
      select: {
        city_id: true,
        city_name: true,
      },
    },
    course_admission_year: true,
    student_career_type: true,
    student_career_aspiration: true,
    student_about: true,
    pastqualificationinfo: {
      select: {
        past_qualification_id: true,
        past_qualification_school_name: true,
        past_qualification_percentage: true,
        passing_year: true,
        qualificationinfo: {
          select: {
            qualification_name: true,
          },
        },
      },
    },
    created_at: true,
    updated_at: true,
  };

  // Personal Profile
  static STUDENT_PERSONAL_PROFILE_SELECT = {
    student_id: true,
    student_full_name: true,
    student_email: true,
    profile_picture: true,
    student_father_name: true,
    student_mother_name: true,
    student_date_of_birth: true,
    student_gender: true,
  };

  // Contact Profile
  static STUDENT_CONTACT_PROFILE_SELECT = {
    contact_primary_number: true,
    contact_secondary_number: true,
    contact_email: true,
    contact_address: true,
    cityinfo: {
      select: {
        city_name: true,
      },
    },
  };

  // Academic Profile
  static STUDENT_ACADEMIC_PROFILE_SELECT = {
    student_university_id: true,
    student_course_id: true,
    branch_id: true,
    semester_id: true,
    course_admission_year: true,
  };

  // Career Profile
  static STUDENT_CAREER_PROFILE_SELECT = {
    student_career_type: true,
    student_career_aspiration: true,
    student_about: true,
  };

  // Past Qualification
  static STUDENT_PAST_QUALIFICATION_PROFILE_SELECT = {
    pastqualificationinfo: {
      select: {
        student_id: true,
        past_qualification_id: true,
        past_qualification_school_name: true,
        past_qualification_percentage: true,
        passing_year: true,
        grade_type: true,
        qualificationinfo: {
          select: {
            qualification_id: true,
            qualification_name: true,
          },
        },
      },
    },
  };
  // Commanly Used Data
  static STUDENT_COMMONLY_USED_DATA_SELECT = {
    student_id: true,
    student_full_name: true,
    student_email: true,
    contact_primary_number: true,
    profile_picture: true,
    student_rating: true,
    student_gender: true,
    created_at: true,
    ...DataConstant.STUDENT_ACADEMIC_PROFILE_SELECT,
  };

  static STUDENT_BASIC_PROFILE_SELECT = {
    student_id: true,
    student_full_name: true,
    profile_picture: true,
    student_course_id: true,
    branch_id: true,
    semester_id: true,
  };
}

/**
 * Get random notification
 * @param {string} fullName
 * @returns {Object}
 */
export const getRandomNotification = (fullName) => {
  const notifications = [
    {
      title: `📚 Oye ${fullName},`,
      body: `Yeh sirf test hai… par agla notification exam date ka bhi ho sakta hai 😅`,
    },
    {
      title: `🍕 ${fullName}, Free Pizza?`,
      body: `Nahi yaar, bas ek test notification hai 😆 (ab bhookh lagi hogi na?)`,
    },
    {
      title: `😴 Good Morning ${fullName}!`,
      body: `Alarm nahi… bas ek test hai. Kal ka class miss mat karna! 😂`,
    },
    {
      title: `🚀 System Check: ${fullName}`,
      body: `Yeh notification bas trial hai… asli wali mein ho sakta hai holiday ka khabar ho 🎉`,
    },
    {
      title: `🤖 ${fullName}, Dhyan do!`,
      body: `Test chal raha hai… par agla notification surprise holiday ka bhi ho sakta hai 👀`,
    },
    {
      title: `😂 ${fullName}, Padhai kar li?`,
      body: `Chinta mat kar, yeh bas test hai. Par agli baar result bhi aa sakta hai 😜`,
    },
    {
      title: `☕ Coffee Time ${fullName}?`,
      body: `Nahi, bas ek test hai… par chaahe toh library jaa ke padh le 😉`,
    },
    {
      title: `🎉 ${fullName}, Tension Mat Le!`,
      body: `Yeh bas ek notification test hai… asli mein toh mazaa aayega 🚀`,
    },
    {
      title: `🚨 Warning: ${fullName} is about to be a Topper!`,
      body: `Bas ek test notification, ab padhai shuru kar de. 😉`,
    },
    {
      title: `👻 Bhoot ${fullName}!`,
      body: `Arey, dar mat. Bas ek test hai, par kal ka assignment submit karna mat bhoolna! 👻`,
    },
    {
      title: `🎯 Target: ${fullName}`,
      body: `Acha... humne tumhein padhai ke liye target kiya hai! 😉 (ye bas test tha)`,
    },
    {
      title: `🎶 ${fullName}, Gaana sun raha hai kya?`,
      body: `Acha, bas ek test hai... par yaad rakh, agla test boring nahi hoga! 😜`,
    },
    {
      title: `🏆 ${fullName}, You've Won!`,
      body: `You've won a test notification! Ab jaake padh le. 🥇`,
    },
    {
      title: `🤫 Shhh, ${fullName}!`,
      body: `Yeh ek secret test hai... ab jaake apne project par kaam kar. 👀`,
    },
    {
      title: `⚡ Power UP ${fullName}!`,
      body: `Battery low nahi hai, bas ek test notification hai. Agla notification quiz ka ho sakta hai. 🔋`,
    },
    {
      title: `🤯 Mind-Blown ${fullName}?`,
      body: `Yeh bas ek test hai. Tumhara asli mind-blown moment exam mein hoga. 😉`,
    },
    {
      title: `💌 A message for ${fullName}`,
      body: `Hello! Yeh bas ek test notification hai. Apne assignments check kar le. 😊`,
    },
    {
      title: `🥳 Congratulations ${fullName}!`,
      body: `Tumne ek test notification successfully receive kiya hai! Ab thoda padhai kar. 😜`,
    },
    {
      title: `🧘‍♂️ Chill ${fullName},`,
      body: `Yeh bas ek test hai. Ab thoda break le aur fir se padhai shuru kar. 😎`,
    },
    {
      title: `⏰ Tick Tock ${fullName},`,
      body: `Samay nikal raha hai. Yeh ek test hai, par exam ka clock bhi chal raha hai. ⌛`,
    },
    {
      title: `🤔 ${fullName}, What's next?`,
      body: `Yeh test notification hai. Agla notification important announcement ka ho sakta hai. 📢`,
    },
    {
      title: `🎮 Game On ${fullName}!`,
      body: `Yeh ek test notification hai. Par padhai bhi ek game hai, aur tum winner ban sakte ho. 🕹️`,
    },
    {
      title: `🤔 ${fullName}, Soch kya raha hai?`,
      body: `Kuch nahi, bas ek test notification. Ab sochna band kar aur padhai kar. 🤓`,
    },
    {
      title: `🤫 Psst... ${fullName}!`,
      body: `Ek secret notification! Test chal raha hai, par next notification surprise test ka bhi ho sakta hai. 🤫`,
    },
    {
      title: `💡 Idea for ${fullName}!`,
      body: `Yeh bas ek test hai, par tumhara next brilliant idea project mein ho sakta hai. ✨`,
    },
    {
      title: `⚠️ Danger! ${fullName},`,
      body: `Exam pass aa raha hai... yeh bas ek test notification hai, par warning real hai! 😱`,
    },
    {
      title: `🎉 Party Time ${fullName}?`,
      body: `Nahi, yeh bas ek test notification hai. Par exam ke baad party ho sakti hai. 😉`,
    },
    {
      title: `📢 ${fullName}, Listen Up!`,
      body: `Yeh ek test notification hai. Agla notification class schedule update ka ho sakta hai. 🗓️`,
    },
    {
      title: `😎 ${fullName} is the Coolest!`,
      body: `Yeh bas ek test notification hai. Par padhai kar ke tum sach mein cool ban sakte ho. 😎`,
    },
    {
      title: `🚀 Blast Off ${fullName}!`,
      body: `Tumhare padhai ke goals ko achieve karne ka samay aa gaya hai! Yeh bas ek test hai. 🚀`,
    },
    {
      title: `❓ ${fullName}, Guess What?`,
      body: `Yeh ek test notification hai. Agla notification quiz questions ka ho sakta hai. 🤔`,
    },
    {
      title: `💌 A note from your professors, ${fullName}`,
      body: `Just a friendly test notification! Don't forget to check your emails for important updates. 📧`,
    },
    {
      title: `✨ A little magic for you, ${fullName}!`,
      body: `This is a test notification. But the magic happens when you start studying! 🪄`,
    },
    {
      title: `🙌 ${fullName}, Hands Up!`,
      body: `Raise your hand if you're ready to ace your exams! This is just a test, but the motivation is real. 😉`,
    },
    {
      title: `🚨 ${fullName}, Humne Tumhe Gher Liya Hai!`,
      body: `Notification, phone, laptop - hum sab jagah hain! Ab padhai shuru kar do, isse pehle ki hum tumhe books se gher lein. 😉`,
    },
  ];

  return notifications[Math.floor(Math.random() * notifications.length)];
};

/**
 * Get random quote
 * @returns {string}
 */
export const getRandomQuote = () => {
  const studentMotivationQuotes = [
    "Wake up and shine! The WiFi of life is waiting to connect you. Don't let your brain run on DMs! 📶✨",
    "Believe in yourself—even your alarm clock ⏰ trusts you’ll wake up eventually. Don't let it down!",
    'Success is like coffee ☕: you only get it if you actually wake up, stop hitting snooze, and brew it (or study for it).',
    "Every morning is a new chance to turn that weekend 'Oops' into a mid-week 'Hell yeah!' 🎉 Get it done.",
    'Be the kind of legendary human your dog 🐕 thinks you are. (Yes, they think you can conquer that exam.) 👑',
    'Dream big 🚀, nap small 😴, hustle always. Your future self is grading your efforts!',
    'Your future self is already clapping for you. 👏 Don’t keep them waiting—start that assignment!',
    'Smile today—it totally confuses the negativity. Plus, it’s a free glow-up. 😉',
    "The best angle to approach any problem (even Math) is the 'try-angle'. 📐 Give it a shot!",
    'Opportunities are like sunrises. 🌅 If you wait too long scrolling TikTok, you miss them. Rise and shine!',
    "Start where you are, use what you have, do what you can. You don't need a full tank to start the engine. 🚗💨",
    "Be a voice, not an echo. Unless it's the voice saying, 'I finished my homework.' Then echo that! 📢",
    'The elevator to success is broken 💔. Take the stairs, they’re great for your quad gains (and your GPA)! 💪📚',
    'Good vibes only ✌️—negative energy will be fined heavily (in lost study time).',
    'Life is like photography 📸: you need the negatives to develop. So embrace the challenges!',
    "When nothing goes right, go left. ⬅️ Then go back and try the problem again. Don't give up!",
    'Every day may not be good, but there’s good in every day. Find your small win. ✨',
    'Don’t wait for inspiration; be the inspiration. Go show that blank page who’s boss. 🖊️',
    'Rise up and attack the day with enthusiasm unknown to mankind. (Or at least the enthusiasm of a student on a pizza day.) 🍕🔥',
    'Do more things that make you forget to check your phone. (Like finally mastering that complicated concept.) 🧠🚫📱',
    'Even the calendar says: WTF after Monday & Tuesday. You survived, now conquer the rest! 🗓️😅',
    "The harder you work, the luckier you get. It’s called the 'Pro-Study-Luck-A-Tor'. 🍀",
    'Be the reason someone smiles today. (Maybe by sharing your notes. 😉) 😊',
    'Don’t just exist—live fully. Go make some memories (after you finish your lecture readings). 🧑‍💻➡️🥳',
    'Be so good they can’t ignore you. Make your GPA your personal hype-man. 💯',
    'When life gives you lemons 🍋, throw them back and demand coffee. ☕ You need fuel for this level-up!',
    "If Plan A doesn’t work, the alphabet has 25 more letters. Don't let one 'F' end your whole story. 📝",
    "Hustle beats talent when talent doesn’t hustle. Don't just be smart; be the one who *shows up*. 🏃",
    'Do one thing every day that scares your comfort zone. (Like raising your hand in a big class.) 🎤💪',
    'Stay strong—Monday can’t last forever. (And neither can that tough assignment.) Keep pushing! 🚀',
    'Focus on the step in front of you, not the whole staircase. One page, one problem, one chapter at a time. 🚶‍♂️📚',
    'Don’t watch the clock ⌚; do what it does: keep going. Your time is now!',
    'Some quit because it’s hard. Winners win because it’s hard. Be a winner, not a whiner! 🏆',
    'Life is short. Smile while you still have teeth. 😁 (And before stress makes you grind them.)',
    'Push yourself, no one else is going to do it for you. You are your own primary energy source! ⚡🔋',
    'Doubt kills more dreams than failure ever will. Delete the doubt folder from your brain. 🚫🧠',
    'Your vibe attracts your tribe. Bring the energy you want to see in your study group. 🤝✨',
    "Stars can’t shine without darkness. You're just in your *development phase* right now. Keep glowing! 🌟",
    'Be yourself—everyone else is already taken (and probably stressing out about the same test). Keep it real! 😎',
    'You can’t have a million-dollar dream with a snooze-button habit. Get up and grind! 💸⏰',
    'Work hard in silence, let your success make the noise. The sound of an A+ is music to the ears! 🤫🎶',
    'Coffee in one hand ☕, ambition in the other. Today’s mission: Total Academic Domination. 🎯',
    'The comeback is always stronger than the setback. Treat that failed quiz as a tutorial! 🎮⬆️',
    'Be the sunshine mixed with a little hurricane. Bright, but powerful enough to crush your goals. ☀️🌪️',
    'Small steps every day lead to big changes. Consistency is the secret cheat code. 🔑',
    'Don’t stop until you’re proud. (And maybe until you can finally take that long, well-deserved nap.) 💤',
    'Do epic stuff. Boring doesn’t make memories (or killer portfolio pieces). 🚀📸',
    'Wake up with determination, go to bed with satisfaction. That’s the student cycle of success. 🔄✅',
    'If opportunity doesn’t knock, build a door. Or better yet, code an API for it! 🚪💻',
  ];

  return studentMotivationQuotes[Math.floor(Math.random() * studentMotivationQuotes.length)];
};
