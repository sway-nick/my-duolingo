import { isProActive } from '../../services/proState.js?v=434.0';
import { ProService } from '../../services/proService.js?v=434.0';
import { getStoryStrings } from './storyTranslations.js?v=434.0';
import { t, getInterfaceLanguage, getWordTranslation } from '../../services/i18n.js?v=434.0';
import { speakWord } from '../../services/audioService.js?v=434.0';
import { toggleFavoriteApi, getUserFavorites, getWords, getUserStudyDaysCount } from '../../services/api.js?v=434.0';
import { AdService } from '../../services/adService.js?v=434.0';
import { checkAndPromptReviewFunnel } from './ReviewFunnelModal.js?v=434.0';
import { QUIZ_WORDS_MAP } from '../favorites/quizWordsTranslations.js?v=434.0';
import { getStoryPollCountsFirestore, submitStoryPollVoteFirestore } from '../../services/firebase.js?v=434.0';
import { getStoryPollStrings } from './storyPollTranslations.js?v=434.0';
import { isRtlLocale } from '../../config/locales.js?v=434.0';

export function adjustPollCountsForVoteChange(countsObj, fromIdx = null, toIdx = null) {
  const next = {
    opt_0: Math.max(0, Number(countsObj?.opt_0) || 0),
    opt_1: Math.max(0, Number(countsObj?.opt_1) || 0),
    opt_2: Math.max(0, Number(countsObj?.opt_2) || 0),
    opt_3: Math.max(0, Number(countsObj?.opt_3) || 0),
  };
  const validFrom = Number.isInteger(fromIdx) && fromIdx >= 0 && fromIdx <= 3;
  const validTo = Number.isInteger(toIdx) && toIdx >= 0 && toIdx <= 3;
  if (validFrom && validTo && fromIdx !== toIdx) {
    next[`opt_${fromIdx}`] = Math.max(0, next[`opt_${fromIdx}`] - 1);
    next[`opt_${toIdx}`] = next[`opt_${toIdx}`] + 1;
  } else if (!validFrom && validTo) {
    next[`opt_${toIdx}`] = next[`opt_${toIdx}`] + 1;
  }
  return next;
}

export function computePollPercentages(counts = [0, 0, 0, 0]) {
  const safe = Array.isArray(counts) ? counts.map((v) => Math.max(0, Number(v) || 0)) : [0, 0, 0, 0];
  const sum = safe.reduce((a, b) => a + b, 0);
  if (sum <= 0) return safe.map(() => 0);
  const raw = safe.map((c) => (c / sum) * 100);
  const floored = raw.map((v) => Math.floor(v));
  const remainder = 100 - floored.reduce((a, b) => a + b, 0);
  const order = raw
    .map((v, i) => ({ i, frac: v - floored[i] }))
    .sort((a, b) => b.frac - a.frac || a.i - b.i);
  for (let k = 0; k < remainder; k++) {
    floored[order[k % order.length].i] += 1;
  }
  return floored;
}

export const MILESTONE_STORIES = {
  "0": {
    "milestone": 0,
    "titleKey": "storyTitle0",
    "translationKey": "storyFull0",
    "badgeKey": "badge0",
    "title": "Japanese Fairy Tales by Yei Theodora Ozaki",
    "author": "Yei Theodora Ozaki",
    "coverImage": "assets/images/my_lord_bag_of_rice.webp",
    "hideFullTranslation": true,
    "audioUrl": "assets/audio/stories/my_lord_bag_of_rice.mp3",
    "remoteAudioUrls": [
      "https://cdn.jsdelivr.net/gh/sway-nick/my-duolingo@main/docs/assets/audio/stories/my_lord_bag_of_rice.mp3",
      "https://raw.githubusercontent.com/sway-nick/my-duolingo/main/docs/assets/audio/stories/my_lord_bag_of_rice.mp3",
      "https://sway-nick.github.io/my-duolingo/assets/audio/stories/my_lord_bag_of_rice.mp3"
    ],
    "audioDuration": 768.09,
    "paragraphTimings": [
          {
                "pIndex": 0,
                "start": 2.59,
                "end": 17.83
          },
          {
                "pIndex": 1,
                "start": 17.83,
                "end": 67.29
          },
          {
                "pIndex": 2,
                "start": 67.29,
                "end": 92.49
          },
          {
                "pIndex": 3,
                "start": 92.49,
                "end": 136.85
          },
          {
                "pIndex": 4,
                "start": 136.85,
                "end": 139.58
          },
          {
                "pIndex": 5,
                "start": 139.58,
                "end": 147.38
          },
          {
                "pIndex": 6,
                "start": 147.38,
                "end": 153.49
          },
          {
                "pIndex": 7,
                "start": 153.49,
                "end": 159.21
          },
          {
                "pIndex": 8,
                "start": 159.21,
                "end": 163.35
          },
          {
                "pIndex": 9,
                "start": 163.35,
                "end": 172.65
          },
          {
                "pIndex": 10,
                "start": 172.65,
                "end": 234.01
          },
          {
                "pIndex": 11,
                "start": 234.01,
                "end": 295.24
          },
          {
                "pIndex": 12,
                "start": 295.24,
                "end": 334.98
          },
          {
                "pIndex": 13,
                "start": 334.98,
                "end": 349.7
          },
          {
                "pIndex": 14,
                "start": 349.7,
                "end": 361.35
          },
          {
                "pIndex": 15,
                "start": 361.35,
                "end": 378.07
          },
          {
                "pIndex": 16,
                "start": 378.07,
                "end": 384.39
          },
          {
                "pIndex": 17,
                "start": 384.39,
                "end": 391.96
          },
          {
                "pIndex": 18,
                "start": 391.96,
                "end": 404.55
          },
          {
                "pIndex": 19,
                "start": 404.55,
                "end": 412.67
          },
          {
                "pIndex": 20,
                "start": 412.67,
                "end": 438.46
          },
          {
                "pIndex": 21,
                "start": 438.46,
                "end": 463
          },
          {
                "pIndex": 22,
                "start": 463,
                "end": 489.72
          },
          {
                "pIndex": 23,
                "start": 489.72,
                "end": 538.77
          },
          {
                "pIndex": 24,
                "start": 538.77,
                "end": 546.64
          },
          {
                "pIndex": 25,
                "start": 546.64,
                "end": 558.52
          },
          {
                "pIndex": 26,
                "start": 558.52,
                "end": 569.72
          },
          {
                "pIndex": 27,
                "start": 569.72,
                "end": 598.37
          },
          {
                "pIndex": 28,
                "start": 598.37,
                "end": 623.12
          },
          {
                "pIndex": 29,
                "start": 623.12,
                "end": 639.37
          },
          {
                "pIndex": 30,
                "start": 639.37,
                "end": 642.45
          },
          {
                "pIndex": 31,
                "start": 642.45,
                "end": 645.36
          },
          {
                "pIndex": 32,
                "start": 645.36,
                "end": 648.11
          },
          {
                "pIndex": 33,
                "start": 648.11,
                "end": 650.7
          },
          {
                "pIndex": 34,
                "start": 650.7,
                "end": 652.88
          },
          {
                "pIndex": 35,
                "start": 652.88,
                "end": 660.51
          },
          {
                "pIndex": 36,
                "start": 660.51,
                "end": 672.78
          },
          {
                "pIndex": 37,
                "start": 672.78,
                "end": 698.25
          },
          {
                "pIndex": 38,
                "start": 698.25,
                "end": 705.72
          },
          {
                "pIndex": 39,
                "start": 705.72,
                "end": 722.15
          },
          {
                "pIndex": 40,
                "start": 722.15,
                "end": 733.04
          },
          {
                "pIndex": 41,
                "start": 733.04,
                "end": 743.05
          },
          {
                "pIndex": 42,
                "start": 743.05,
                "end": 754.61
          },
          {
                "pIndex": 43,
                "start": 754.61,
                "end": 768.09
          }
    ],
    "paragraphs": [
      "Long, long ago there lived, in Japan a brave warrior known to all as Tawara Toda, or “My Lord Bag of Rice.” His true name was Fujiwara Hidesato, and there is a very interesting story of how he came to change his name.",
      "One day he sallied forth in search of adventures, for he had the nature of a warrior and could not bear to be idle. So he buckled on his two swords, took his huge bow, much taller than himself, in his hand, and slinging his quiver on his back started out. He had not gone far when he came to the bridge of Seta-no-Karashi spanning one end of the beautiful Lake Biwa. No sooner had he set foot on the bridge than he saw lying right across his path a huge serpent-dragon. Its body was so big that it looked like the trunk of a large pine tree and it took up the whole width of the bridge. One of its huge claws rested on the parapet of one side of the bridge, while its tail lay right against the other. The monster seemed to be asleep, and as it breathed, fire and smoke came out of its nostrils.",
      "At first Hidesato could not help feeling alarmed at the sight of this horrible reptile lying in his path, for he must either turn back or walk right over its body. He was a brave man, however, and putting aside all fear went forward dauntlessly. Crunch, crunch! he stepped now on the dragon’s body, now between its coils, and without even one glance backward he went on his way.",
      "He had only gone a few steps when he heard some one calling him from behind. On turning back he was much surprised to see that the monster dragon had entirely disappeared and in its place was a strange-looking man, who was bowing most ceremoniously to the ground. His red hair streamed over his shoulders and was surmounted by a crown in the shape of a dragon’s head, and his sea-green dress was patterned with shells. Hidesato knew at once that this was no ordinary mortal and he wondered much at the strange occurrence. Where had the dragon gone in such a short space of time? Or had it transformed itself into this man, and what did the whole thing mean? While these thoughts passed through his mind he had come up to the man on the bridge and now addressed him:",
      "“Was it you that called me just now?”",
      "“Yes, it was I,” answered the man: “I have an earnest request to make to you. Do you think you can grant it to me?”",
      "“If it is in my power to do so I will,” answered Hidesato, “but first tell me who you are?”",
      "“I am the Dragon King of the Lake, and my home is in these waters just under this bridge.”",
      "“And what is it you have to ask of me!” said Hidesato.",
      "“I want you to kill my mortal enemy the centipede, who lives on the mountain beyond,” and the Dragon King pointed to a high peak on the opposite shore of the lake.",
      "“I have lived now for many years in this lake and I have a large family of children and grand-children. For some time past we have lived in terror, for a monster centipede has discovered our home, and night after night it comes and carries off one of my family. I am powerless to save them. If it goes on much longer like this, not only shall I lose all my children, but I myself must fall a victim to the monster. I am, therefore, very unhappy, and in my extremity I determined to ask the help of a human being. For many days with this intention I have waited on the bridge in the shape of the horrible serpent-dragon that you saw, in the hope that some strong brave man would come along. But all who came this way, as soon as they saw me were terrified and ran away as fast as they could. You are the first man I have found able to look at me without fear, so I knew at once that you were a man of great courage. I beg you to have pity upon me. Will you not help me and kill my enemy the centipede?”",
      "Hidesato felt very sorry for the Dragon King on hearing his story, and readily promised to do what he could to help him. The warrior asked where the centipede lived, so that he might attack the creature at once. The Dragon King replied that its home was on the mountain Mikami, but that as it came every night at a certain hour to the palace of the lake, it would be better to wait till then. So Hidesato was conducted to the palace of the Dragon King, under the bridge. Strange to say, as he followed his host downwards the waters parted to let them pass, and his clothes did not even feel damp as he passed through the flood. Never had Hidesato seen anything so beautiful as this palace built of white marble beneath the lake. He had often heard of the Sea King’s palace at the bottom of the sea, where all the servants and retainers were salt-water fishes, but here was a magnificent building in the heart of Lake Biwa. The dainty goldfishes, red carp, and silvery trout, waited upon the Dragon King and his guest.",
      "Hidesato was astonished at the feast that was spread for him. The dishes were crystallized lotus leaves and flowers, and the chopsticks were of the rarest ebony. As soon as they sat down, the sliding doors opened and ten lovely goldfish dancers came out, and behind them followed ten red-carp musicians with the koto and the samisen. Thus the hours flew by till midnight, and the beautiful music and dancing had banished all thoughts of the centipede. The Dragon King was about to pledge the warrior in a fresh cup of wine when the palace was suddenly shaken by a tramp, tramp! as if a mighty army had begun to march not far away.",
      "Hidesato and his host both rose to their feet and rushed to the balcony, and the warrior saw on the opposite mountain two great balls of glowing fire coming nearer and nearer. The Dragon King stood by the warrior’s side trembling with fear.",
      "“The centipede! The centipede! Those two balls of fire are its eyes. It is coming for its prey! Now is the time to kill it.”",
      "Hidesato looked where his host pointed, and, in the dim light of the starlit evening, behind the two balls of fire he saw the long body of an enormous centipede winding round the mountains, and the light in its hundred feet glowed like so many distant lanterns moving slowly towards the shore.",
      "Hidesato showed not the least sign of fear. He tried to calm the Dragon King.",
      "“Don’t be afraid. I shall surely kill the centipede. Just bring me my bow and arrows.”",
      "The Dragon King did as he was bid, and the warrior noticed that he had only three arrows left in his quiver. He took the bow, and fitting an arrow to the notch, took careful aim and let fly.",
      "The arrow hit the centipede right in the middle of its head, but instead of penetrating, it glanced off harmless and fell to the ground.",
      "Nothing daunted, Hidesato took another arrow, fitted it to the notch of the bow and let fly. Again the arrow hit the mark, it struck the centipede right in the middle of its head, only to glance off and fall to the ground. The centipede was invulnerable to weapons! When the Dragon King saw that even this brave warrior’s arrows were powerless to kill the centipede, he lost heart and began to tremble with fear.",
      "The warrior saw that he had now only one arrow left in his quiver, and if this one failed he could not kill the centipede. He looked across the waters. The huge reptile had wound its horrid body seven times round the mountain and would soon come down to the lake. Nearer and nearer gleamed fireballs of eyes, and the light of its hundred feet began to throw reflections in the still waters of the lake.",
      "Then suddenly the warrior remembered that he had heard that human saliva was deadly to centipedes. But this was no ordinary centipede. This was so monstrous that even to think of such a creature made one creep with horror. Hidesato determined to try his last chance. So taking his last arrow and first putting the end of it in his mouth, he fitted the notch to his bow, took careful aim once more and let fly.",
      "This time the arrow again hit the centipede right in the middle of its head, but instead of glancing off harmlessly as before, it struck home to the creature’s brain. Then with a convulsive shudder the serpentine body stopped moving, and the fiery light of its great eyes and hundred feet darkened to a dull glare like the sunset of a stormy day, and then went out in blackness. A great darkness now overspread the heavens, the thunder rolled and the lightning flashed, and the wind roared in fury, and it seemed as if the world were coming to an end. The Dragon King and his children and retainers all crouched in different parts of the palace, frightened to death, for the building was shaken to its foundation. At last the dreadful night was over. Day dawned beautiful and clear. The centipede was gone from the mountain.",
      "Then Hidesato called to the Dragon King to come out with him on the balcony, for the centipede was dead and he had nothing more to fear.",
      "Then all the inhabitants of the palace came out with joy, and Hidesato pointed to the lake. There lay the body of the dead centipede floating on the water, which was dyed red with its blood.",
      "The gratitude of the Dragon King knew no bounds. The whole family came and bowed down before the warrior, calling him their preserver and the bravest warrior in all Japan.",
      "Another feast was prepared, more sumptuous than the first. All kinds of fish, prepared in every imaginable way, raw, stewed, boiled and roasted, served on coral trays and crystal dishes, were put before him, and the wine was the best that Hidesato had ever tasted in his life. To add to the beauty of everything the sun shone brightly, the lake glittered like a liquid diamond, and the palace was a thousand times more beautiful by day than by night.",
      "His host tried to persuade the warrior to stay a few days, but Hidesato insisted on going home, saying that he had now finished what he had come to do, and must return. The Dragon King and his family were all very sorry to have him leave so soon, but since he would go they begged him to accept a few small presents (so they said) in token of their gratitude to him for delivering them forever from their horrible enemy the centipede.",
      "As the warrior stood in the porch taking leave, a train of fish was suddenly transformed into a retinue of men, all wearing ceremonial robes and dragon’s crowns on their heads to show that they were servants of the great Dragon King. The presents that they carried were as follows:",
      "First, a large bronze bell.",
      "Second, a bag of rice.",
      "Third, a roll of silk.",
      "Fourth, a cooking pot.",
      "Fifth, a bell.",
      "Hidesato did not want to accept all these presents, but as the Dragon King insisted, he could not well refuse.",
      "The Dragon King himself accompanied the warrior as far as the bridge, and then took leave of him with many bows and good wishes, leaving the procession of servants to accompany Hidesato to his house with the presents.",
      "The warrior’s household and servants had been very much concerned when they found that he did not return the night before, but they finally concluded that he had been kept by the violent storm and had taken shelter somewhere. When the servants on the watch for his return caught sight of him they called to every one that he was approaching, and the whole household turned out to meet him, wondering much what the retinue of men, bearing presents and banners, that followed him, could mean.",
      "As soon as the Dragon King’s retainers had put down the presents they vanished, and Hidesato told all that had happened to him.",
      "The presents which he had received from the grateful Dragon King were found to be of magic power. The bell only was ordinary, and as Hidesato had no use for it he presented it to the temple near by, where it was hung up, to boom out the hour of day over the surrounding neighborhood.",
      "The single bag of rice, however much was taken from it day after day for the meals of the knight and his whole family, never grew less—the supply in the bag was inexhaustible.",
      "The roll of silk, too, never grew shorter, though time after time long pieces were cut off to make the warrior a new suit of clothes to go to Court in at the New Year.",
      "The cooking pot was wonderful, too. No matter what was put into it, it cooked deliciously whatever was wanted without any firing—truly a very economical saucepan.",
      "The fame of Hidesato’s fortune spread far and wide, and as there was no need for him to spend money on rice or silk or firing, he became very rich and prosperous, and was henceforth known as My Lord Bag of Rice."
    ]
  },
  "1": {
    "milestone": 1,
    "titleKey": "storyTitle1",
    "translationKey": "storyFull1",
    "badgeKey": "badge1",
    "title": "Aladdin and the Magic Lamp",
    "coverImage": "assets/images/aladdin_and_the_magic_lamp.webp",
    "hideFullTranslation": true,
    "isBonus": true,
    "isProOnly": true,
    "audioUrl": "assets/audio/stories/aladdin_and_the_magic_lamp.mp3",
    "remoteAudioUrls": [
      "https://cdn.jsdelivr.net/gh/sway-nick/my-duolingo@main/docs/assets/audio/stories/aladdin_and_the_magic_lamp.mp3",
      "https://raw.githubusercontent.com/sway-nick/my-duolingo/main/docs/assets/audio/stories/aladdin_and_the_magic_lamp.mp3",
      "https://sway-nick.github.io/my-duolingo/assets/audio/stories/aladdin_and_the_magic_lamp.mp3"
    ],
    "audioDuration": 391.01,
    "paragraphTimings": [
          {
                "pIndex": 0,
                "start": 2.63,
                "end": 25.65
          },
          {
                "pIndex": 1,
                "start": 25.65,
                "end": 47.69
          },
          {
                "pIndex": 2,
                "start": 47.69,
                "end": 67.19
          },
          {
                "pIndex": 3,
                "start": 67.19,
                "end": 103.75
          },
          {
                "pIndex": 4,
                "start": 103.75,
                "end": 125.71
          },
          {
                "pIndex": 5,
                "start": 125.71,
                "end": 149.2
          },
          {
                "pIndex": 6,
                "start": 149.2,
                "end": 168.01
          },
          {
                "pIndex": 7,
                "start": 168.01,
                "end": 178.28
          },
          {
                "pIndex": 8,
                "start": 178.28,
                "end": 196.54
          },
          {
                "pIndex": 9,
                "start": 196.54,
                "end": 216.94
          },
          {
                "pIndex": 10,
                "start": 216.94,
                "end": 244.42
          },
          {
                "pIndex": 11,
                "start": 244.42,
                "end": 264
          },
          {
                "pIndex": 12,
                "start": 264,
                "end": 287.32
          },
          {
                "pIndex": 13,
                "start": 287.32,
                "end": 309.31
          },
          {
                "pIndex": 14,
                "start": 309.31,
                "end": 336.84
          },
          {
                "pIndex": 15,
                "start": 336.84,
                "end": 358.65
          },
          {
                "pIndex": 16,
                "start": 358.65,
                "end": 377.44
          },
          {
                "pIndex": 17,
                "start": 377.44,
                "end": 391.01
          }
    ],
    "paragraphs": [
          "A long time ago, in a busy city in the East, there lived a poor boy named Aladdin. His father had died when Aladdin was very young, so he lived alone with his mother. They had very little money, and his mother worked hard every day spinning cotton to buy food. Aladdin was a kind boy, but he preferred playing in the streets with his friends instead of working.",
          "One day, a tall stranger arrived in the city. He was actually a wicked sorcerer from a faraway land, but he had a clever plan. He approached Aladdin in the market and smiled warmly. \"My dear boy!\" he said. \"I am your father’s brother. I have traveled for many years to find you and help your family.\"",
          "Aladdin was surprised, and his mother was overjoyed. The stranger bought Aladdin fine new clothes and gave his mother gold coins. The next morning, the sorcerer asked Aladdin to walk with him outside the city. They walked for hours until they reached a quiet valley between two high mountains.",
          "The sorcerer built a small fire, threw some strange powder into it, and spoke magic words. Suddenly, the ground shook, and a heavy stone slab appeared with a brass ring in the center. \"Under this stone is a secret cave,\" the sorcerer said. \"Only you can enter it. Go down the stairs, walk through the halls of gold and jewels, and do not touch anything. At the very end, you will find an old oil lamp. Bring it to me.\" Before Aladdin went down, the sorcerer slipped a magic ring onto Aladdin’s finger for protection.",
          "Aladdin climbed down into the cave. It was breathtaking. Trees were covered with sparkling rubies, emeralds, and diamonds. Aladdin remembered the warning, though he did put a few shining fruits from the trees into his pockets, thinking they were just pretty glass. At the end of the cave, he found the dusty old lamp.",
          "When Aladdin returned to the entrance, the stairs were too steep to climb while holding the lamp. \"Give me the lamp first, and then I will pull you out!\" the sorcerer shouted angrily. Aladdin was afraid the man would leave him behind, so he refused. Furious, the sorcerer spoke another spell, and the heavy stone slammed shut, trapping Aladdin in the dark.",
          "For two days, Aladdin sat in the darkness, crying and praying. Accidentally, he rubbed the magic ring on his finger. Instantly, a huge genie appeared in a cloud of smoke. \"I am the Genie of the Ring,\" the spirit boomed. \"What is your wish?\"",
          "\"Take me home to my mother!\" Aladdin cried. In the blink of an eye, Aladdin was standing in his own house, still holding the old lamp.",
          "When Aladdin’s mother saw the dirty lamp, she decided to clean it so they could sell it for food. As soon as she rubbed it, a giant, powerful genie burst out of the spout, filling the whole room. \"I am the Genie of the Lamp!\" he thundered. \"Your wish is my command.\"",
          "Aladdin quickly asked for a feast. Immediately, silver plates filled with delicious food appeared on the table. From that day on, Aladdin and his mother were never hungry again. Aladdin sold the silver plates and used the lamp wisely, growing into a polite, educated, and handsome young man.",
          "Years later, Aladdin saw the Sultan’s daughter, Princess Jasmine, riding through the city. She was the most beautiful woman he had ever seen, and he fell deeply in love with her. Aladdin sent his mother to the Sultan’s palace with a bowl full of the sparkling jewels he had taken from the cave. The Sultan was amazed by the gift, but he demanded one more thing: Aladdin had to build a magnificent palace for the princess in a single night.",
          "Aladdin rubbed the magic lamp, and by the next morning, a palace of white marble and gold stood across from the Sultan’s home. The Sultan kept his promise, and Aladdin and Jasmine were married in a grand celebration. They lived happily together, and the people of the city loved Aladdin for his generosity.",
          "However, far away in his homeland, the wicked sorcerer discovered that Aladdin was still alive and had the magic lamp. Filled with rage, he traveled back to the city and disguised himself as an old merchant. Walking past Aladdin’s palace while Aladdin was away hunting, he shouted, \"New lamps for old! Trade your old lamps for shiny new ones!\"",
          "Princess Jasmine heard him from the window. She did not know the secret of Aladdin’s dusty old lamp, so she sent a servant to trade it for a bright new one. The moment the sorcerer held the magic lamp, he laughed cruelly and rubbed it. He ordered the genie to carry the entire palace—with the princess inside—to a distant desert in Africa.",
          "When Aladdin returned, his palace and his wife were gone. The Sultan was furious and gave Aladdin forty days to find his daughter. Heartbroken, Aladdin wandered into the countryside. As he washed his hands in a river, he accidentally rubbed the magic ring he still wore. The Genie of the Ring appeared. He could not undo the work of the more powerful Genie of the Lamp, but he could take Aladdin to the palace.",
          "In a flash, Aladdin arrived in the desert and sneaked into the palace through a window. Jasmine was overjoyed to see him. Together, they made a plan. That evening, the princess invited the sorcerer to dinner and secretly poured a strong sleeping potion into his cup. The sorcerer drank it and fell into a deep sleep.",
          "Aladdin quickly stepped out from behind a curtain, took the magic lamp from the sorcerer’s belt, and rubbed it. The Genie of the Lamp appeared, delighted to serve his true master again. Aladdin wished for the palace to be returned to its rightful place, leaving the wicked sorcerer behind in the desert forever.",
          "The next morning, the Sultan looked out his window and saw the marble palace shining in the sun once more. Aladdin and Jasmine were reunited with their family, and they lived in peace and happiness for the rest of their lives."
    ]
  },
  "2": {
    "milestone": 2,
    "titleKey": "storyTitle2",
    "translationKey": "storyFull2",
    "badgeKey": "badge2",
    "title": "The Elves and the Shoemaker",
    "coverImage": "assets/images/elves_and_the_shoemaker.webp",
    "hideFullTranslation": true,
    "isBonus": true,
    "isProOnly": false,
    "isAdUnlockable": true,
    "adUnlockStorageKey": "myduo_story_2_ad_unlocked",
    "audioUrl": "assets/audio/stories/elves_and_the_shoemaker.mp3",
    "remoteAudioUrls": [
      "https://cdn.jsdelivr.net/gh/sway-nick/my-duolingo@main/docs/assets/audio/stories/elves_and_the_shoemaker.mp3",
      "https://raw.githubusercontent.com/sway-nick/my-duolingo/main/docs/assets/audio/stories/elves_and_the_shoemaker.mp3",
      "https://sway-nick.github.io/my-duolingo/assets/audio/stories/elves_and_the_shoemaker.mp3"
    ],
    "audioDuration": 191.43,
    "paragraphTimings": [
      { "pIndex": 0, "start": 2.54, "end": 16.13 },
      { "pIndex": 1, "start": 16.13, "end": 24.85 },
      { "pIndex": 2, "start": 24.85, "end": 39.83 },
      { "pIndex": 3, "start": 39.83, "end": 53.62 },
      { "pIndex": 4, "start": 53.62, "end": 67.47 },
      { "pIndex": 5, "start": 67.47, "end": 79.79 },
      { "pIndex": 6, "start": 79.79, "end": 89.16 },
      { "pIndex": 7, "start": 89.16, "end": 97.1 },
      { "pIndex": 8, "start": 97.1, "end": 109.42 },
      { "pIndex": 9, "start": 109.42, "end": 126.35 },
      { "pIndex": 10, "start": 126.35, "end": 144.47 },
      { "pIndex": 11, "start": 144.47, "end": 156.31 },
      { "pIndex": 12, "start": 156.31, "end": 181.27 },
      { "pIndex": 13, "start": 181.27, "end": 191.43 }
    ],
    "paragraphs": [
      "Once upon a time, there was a poor shoemaker who worked very hard, yet he still could not earn enough money to live. At last, he had nothing left in his shop except enough leather to make just one pair of shoes.",
      "In the evening, he cut out the leather so that he could sew the shoes the next morning. Then he said his prayers and went peacefully to sleep.",
      "Early the next morning, the shoemaker went to his workbench—and could hardly believe his eyes! There stood the pair of shoes, completely finished. Not a single stitch was out of place; they were a true masterpiece.",
      "Soon after, a customer walked into the shop. He liked the shoes so much that he paid more than the usual price for them. With that money, the shoemaker was able to buy enough leather for two pairs of shoes.",
      "That evening, he cut out the leather again and went to bed. In the morning, two pairs of beautiful shoes were waiting on his table! They sold quickly, and with the money, he bought leather for four pairs.",
      "This went on for weeks. Whatever the shoemaker cut out in the evening was neatly sewn into wonderful shoes by morning. Soon, the shoemaker and his wife were no longer poor.",
      "One snowy evening just before Christmas, the shoemaker said to his wife, \"How would it be if we stayed up tonight to see who has been helping us so kindly?\"",
      "His wife thought it was a wonderful idea. She lit a candle, and they hid behind the coats hanging in the corner of the room.",
      "At midnight, the door quietly opened, and in came two tiny, cheerful elves. They wore no clothes at all—only ragged little aprons—and they were shivering from the cold.",
      "They jumped onto the workbench, picked up the cut leather, and began to stitch, sew, and hammer with their tiny fingers so fast that the shoemaker could barely follow their movements. Before dawn, all the shoes were finished, and the two little elves ran away into the night.",
      "The next morning, the wife said, \"The little elves have made us rich, and we must show our gratitude. They are running around in the cold with nothing to wear! I will make them little shirts, coats, trousers, and warm socks, and you can make each of them a tiny pair of shoes.\"",
      "The shoemaker happily agreed. On Christmas Eve, instead of laying out leather on the workbench, they placed the tiny new clothes and little shoes on the table, and hid again to watch.",
      "At midnight, the elves skipped in, ready to work. When they saw the tiny clothes instead of leather, they looked surprised at first, and then burst into laughter of pure delight! They quickly put on the warm coats, trousers, and little shoes, danced happily around the workbench, and sang:\n\"Now we are boys so fine to see,\nWhy should we longer cobblers be?\"",
      "They danced right out the door and never came back again. Yet from that Christmas onward, good luck stayed with the shoemaker and his wife for the rest of their lives."
    ],
    "poll": {
      "id": "elves_shoemaker",
      "heading": "📊 Reader Poll",
      "question": "What is the main takeaway from \"The Elves and the Shoemaker\" that resonates with you most?",
      "options": [
        {
          "shortLabel": "Sincere gratitude always comes back (Soul's view)",
          "text": "Sincere gratitude always comes back — by giving gifts to the elves, the couple showed true humanity and secured their good fortune for life.",
          "responseTitle": "The Soul's View — Classic Moral",
          "responseBody": "You are right on the mark, and your intuition hits the very heart of this story. You see the world through humanity, trust, and harmony. In your view, miracles do not happen out of calculation — they arrive as a response to pure intentions. The shoemaker and his wife were neither greedy nor eager to hold onto their magical helpers by force. Seeing that the little creatures were freezing, they answered warmth with warmth. That selfless gesture lifted their relationship with the world to a higher level: the magic vanished, yet something far more lasting remained — blessing and good fortune independent of outer circumstances. You know how to value what truly matters: human dignity and the grace to say thank you in time."
        },
        {
          "shortLabel": "Don't fix what works (Leader's view)",
          "text": "Don't fix what already works — by giving clothes, the shoemaker broke an ideal business model and lost the chance to scale with talented helpers.",
          "responseTitle": "The Leader's View — Business Logic",
          "responseBody": "Your choice reflects the mindset of a sharp strategist and pragmatist. In this tale, you see not merely a charming legend, but a clear case study in resource management. From a business standpoint, the shoemaker possessed a unique system: overnight production with zero labor cost, flawless quality, and high margins. Instead of studying the workers' motivation, organizing the process, or scaling success, the hero acted on emotion, disrupted a smoothly running engine, and lost the asset completely. You know how to separate personal impulses from systemic results and understand the golden rule of management: before changing a system, make sure you know what keeps it running."
        },
        {
          "shortLabel": "A tale of immaturity and exploitation (Critic's view)",
          "text": "A tale of immaturity and exploitation — a grown master simply profited from the unpaid night labor of tiny elves instead of acting like a real professional.",
          "responseTitle": "The Critic's View — Labor & Responsibility",
          "responseBody": "You look straight to the root and refuse to be fooled by pretty packaging. Your perspective is that of a grounded adult who values professionalism, fair boundaries, and accountability. You accurately spotted what is usually hidden behind the word \"magic\": a grown craftsman shifted his work onto smaller, weaker beings, claimed the fruits of someone else's labor, and never tried to grow in his own trade. And the final \"gift\" of tiny clothes looks like a belated, meager payment for weeks of heavy night work — after which the \"employees\" understandably walked out. You know how to spot hidden manipulation, respect others' work, and never mistake immaturity for virtue."
        },
        {
          "shortLabel": "What's left unsaid says more (Philosopher's view)",
          "text": "What's left unsaid matters more — who the elves really were, why they left, and what happened to the shoemaker afterward is for each reader to decide.",
          "responseTitle": "The Philosopher's View — Hidden Subtext",
          "responseBody": "Your choice reveals depth of thought and an eye for the bigger picture. You refuse ready-made labels because you understand that real stories begin where the text ends. In your reading, \"The Elves and the Shoemaker\" is a mirror in which everyone sees themselves, while the deepest questions remain off the page. Why did the elves come to that particular house? Were they truly free in their labor or paying off an ancient debt? And was the shoemaker really happy after they left, or did his workshop slowly grow empty again? You are comfortable with uncertainty, unafraid of awkward questions, and skilled at finding hidden meaning where most see only the surface."
        }
      ]
    }
  },
  "50": {
    "milestone": 50,
    "titleKey": "storyTitle50",
    "translationKey": "storyFull50",
    "badgeKey": "badge50",
    "title": "Meeting Someone New",
    "paragraphs": [
      "— Hi, is this seat free?",
      "— Yes, go ahead.",
      "— Thanks. I'm Maya. What's your name?",
      "— I'm Leo. Nice to meet you.",
      "— Nice to meet you too. Are you new here?",
      "— Yes, I moved here last week.",
      "— Welcome! How are you finding the city?",
      "— I like it so far. People are really friendly."
    ]
  },
  "100": {
    "milestone": 100,
    "titleKey": "storyTitle100",
    "translationKey": "storyFull100",
    "badgeKey": "badge100",
    "title": "At Home",
    "paragraphs": [
      "— Have you seen my keys?",
      "— They're on the table, next to your bag.",
      "— Oh, thanks. I'm always losing them.",
      "— No problem. Are you going out?",
      "— Yes, I need to buy some milk.",
      "— Can you get some bread too?",
      "— Sure. Do we need anything else?",
      "— Just apples. We have everything else."
    ]
  },
  "150": {
    "milestone": 150,
    "titleKey": "storyTitle150",
    "translationKey": "storyFull150",
    "badgeKey": "badge150",
    "title": "At the Coffee Shop",
    "paragraphs": [
      "— Hi! What can I get for you?",
      "— Could I have a small latte, please?",
      "— Sure. Would you like it hot or iced?",
      "— Hot, please. And a cheese sandwich.",
      "— For here or to go?",
      "— To go, please. How much is that?",
      "— That's six fifty.",
      "— Here you go. Thanks!"
    ]
  },
  "200": {
    "milestone": 200,
    "titleKey": "storyTitle200",
    "translationKey": "storyFull200",
    "badgeKey": "badge200",
    "title": "At the Store",
    "paragraphs": [
      "— Excuse me, do you have this shirt in blue?",
      "— Let me check. What size do you need?",
      "— Medium, please.",
      "— Here you are. Would you like to try it on?",
      "— Yes. Where are the fitting rooms?",
      "— Over there, next to the mirror.",
      "— It fits well. How much is it?",
      "— It's twenty-five.",
      "— I'll take it."
    ]
  },
  "250": {
    "milestone": 250,
    "titleKey": "storyTitle250",
    "translationKey": "storyFull250",
    "badgeKey": "badge250",
    "title": "On the Street",
    "paragraphs": [
      "— Excuse me, is there a bank near here?",
      "— Yes. Go straight and turn left at the traffic lights.",
      "— Is it far?",
      "— No, about five minutes on foot.",
      "— Is it next to the supermarket?",
      "— That's right, across from the bus stop.",
      "— Great, thanks for your help.",
      "— You're welcome. Have a nice day!"
    ]
  },
  "300": {
    "milestone": 300,
    "titleKey": "storyTitle300",
    "translationKey": "storyFull300",
    "badgeKey": "badge300",
    "title": "At the Bus Stop",
    "paragraphs": [
      "— Does this bus go downtown?",
      "— Yes, but it takes about twenty minutes.",
      "— Can I pay by card?",
      "— Of course. Just tap when you get on.",
      "— Could you tell me when we reach the museum?",
      "— Sure. It's three stops after the library.",
      "— Thanks. I'm new to this route.",
      "— No worries. I'll let you know."
    ]
  },
  "350": {
    "milestone": 350,
    "titleKey": "storyTitle350",
    "translationKey": "storyFull350",
    "badgeKey": "badge350",
    "title": "A Phone Call",
    "paragraphs": [
      "— Hi, it's Nina. Is Tom there?",
      "— One moment. I'll get him.",
      "— Hi, Nina. What's up?",
      "— Are we still meeting after work?",
      "— Yes, but I may be ten minutes late.",
      "— That's fine. I'll wait by the entrance.",
      "— Great. I'll call if anything changes.",
      "— See you soon."
    ]
  },
  "400": {
    "milestone": 400,
    "titleKey": "storyTitle400",
    "translationKey": "storyFull400",
    "badgeKey": "badge400",
    "title": "Making Plans",
    "paragraphs": [
      "— Are you free on Saturday?",
      "— I think so. What's the plan?",
      "— There's a new film at the cinema.",
      "— Sounds good. What time does it start?",
      "— At seven. Shall we meet at half past six?",
      "— Can we meet a little later? I finish work at six.",
      "— Sure. Let's meet at quarter to seven.",
      "— Perfect. I'll book the tickets."
    ]
  },
  "450": {
    "milestone": 450,
    "titleKey": "storyTitle450",
    "translationKey": "storyFull450",
    "badgeKey": "badge450",
    "title": "At the Restaurant",
    "paragraphs": [
      "— Good evening. Do you have a table for two?",
      "— Yes. Do you have a reservation?",
      "— No, we don't. Is that a problem?",
      "— Not at all. Please follow me.",
      "— Could we see the menu, please?",
      "— Of course. The chicken is very popular today.",
      "— Great. I'll have that, and water, please.",
      "— Certainly. I'll be back in a moment."
    ]
  },
  "500": {
    "milestone": 500,
    "titleKey": "storyTitle500",
    "translationKey": "storyFull500",
    "badgeKey": "badge500",
    "title": "At the Supermarket",
    "paragraphs": [
      "— Excuse me, where can I find rice?",
      "— Aisle four, next to the pasta.",
      "— Thanks. Is this brand any good?",
      "— Yes, I buy it all the time.",
      "— Oh, it's on sale today.",
      "— It is. The larger bag is cheaper per kilo.",
      "— Good point. I'll take that one.",
      "— Do you need a bag?",
      "— No, thanks. I brought my own."
    ]
  },
  "550": {
    "milestone": 550,
    "titleKey": "storyTitle550",
    "translationKey": "storyFull550",
    "badgeKey": "badge550",
    "title": "At the Doctor's",
    "paragraphs": [
      "— Hello, I have an appointment at ten.",
      "— What's your name, please?",
      "— Daniel Reed.",
      "— Thank you. Please take a seat; the doctor will be with you soon.",
      "— Should I fill out this form?",
      "— Yes, just add your address and phone number.",
      "— Here you go. I've had a cough for three days.",
      "— All right. The doctor will ask you a few questions."
    ]
  },
  "600": {
    "milestone": 600,
    "titleKey": "storyTitle600",
    "translationKey": "storyFull600",
    "badgeKey": "badge600",
    "title": "At the Pharmacy",
    "paragraphs": [
      "— Hi, can you help me? I need something for a headache.",
      "— Of course. How long have you had it?",
      "— Since this morning. I don't have a fever.",
      "— Are you taking any other medicine?",
      "— No, nothing at the moment.",
      "— All right. Please read the instructions on the package.",
      "— Can I take it with food?",
      "— Check the label, and ask a doctor if you are unsure."
    ]
  },
  "650": {
    "milestone": 650,
    "titleKey": "storyTitle650",
    "translationKey": "storyFull650",
    "badgeKey": "badge650",
    "title": "At the Train Station",
    "paragraphs": [
      "— Hi, I'd like a return ticket to Brighton.",
      "— Sure. When would you like to come back?",
      "— Tomorrow evening, please.",
      "— The next train leaves at 10:15 from platform three.",
      "— Does it stop at Central Station?",
      "— Yes, and the journey takes just under an hour.",
      "— Great. Is a seat reserved for me?",
      "— Yes, seat 14A. Have a good trip!"
    ]
  },
  "700": {
    "milestone": 700,
    "titleKey": "storyTitle700",
    "translationKey": "storyFull700",
    "badgeKey": "badge700",
    "title": "At the Airport",
    "paragraphs": [
      "— Good morning. Can I see your passport, please?",
      "— Of course. Here it is.",
      "— Are you checking in any bags?",
      "— Just this suitcase. I have a backpack with me.",
      "— Please put the suitcase on the scale.",
      "— No problem. Is everything okay?",
      "— Yes. Here's your boarding pass. Your gate is 18.",
      "— When does boarding start?"
    ]
  },
  "750": {
    "milestone": 750,
    "titleKey": "storyTitle750",
    "translationKey": "storyFull750",
    "badgeKey": "badge750",
    "title": "At the Hotel",
    "paragraphs": [
      "— Hello, I have a reservation under the name Patel.",
      "— Welcome. Could I see your ID, please?",
      "— Sure. Is breakfast included?",
      "— Yes, it's served from seven to ten.",
      "— What's the Wi-Fi password?",
      "— It's on this card. Check-out is at eleven.",
      "— Could I leave my bags here after check-out?",
      "— Of course. Enjoy your stay!"
    ]
  },
  "800": {
    "milestone": 800,
    "titleKey": "storyTitle800",
    "translationKey": "storyFull800",
    "badgeKey": "badge800",
    "title": "Something Went Wrong",
    "paragraphs": [
      "— Excuse me, my room key isn't working.",
      "— Sorry about that. Which room are you in?",
      "— Room 305. The light flashes, but the door won't open.",
      "— Let me try it. You're right; the card has expired.",
      "— Could you make me a new one?",
      "— Of course. I'll activate this card for you.",
      "— Thanks. Could you check that it works?",
      "— Sure. Try it now. Have a good evening."
    ]
  },
  "850": {
    "milestone": 850,
    "titleKey": "storyTitle850",
    "translationKey": "storyFull850",
    "badgeKey": "badge850",
    "title": "Meeting a New Neighbor",
    "paragraphs": [
      "— Hi, I think we're neighbors. I moved into the flat next door.",
      "— Oh, welcome! I'm Sara.",
      "— Nice to meet you. I'm Ben.",
      "— Do you need a hand with those boxes?",
      "— That's very kind, thanks. I've got a few more in the car.",
      "— No problem. I can help you carry them upstairs.",
      "— Thanks! I'll bring the boxes in, then make some coffee.",
      "— Sounds good. Come by later if you need anything."
    ]
  },
  "900": {
    "milestone": 900,
    "titleKey": "storyTitle900",
    "translationKey": "storyFull900",
    "badgeKey": "badge900",
    "title": "At Work",
    "paragraphs": [
      "— Hi, you must be Emma. I'm Daniel, your team lead.",
      "— Nice to meet you. It's my first day.",
      "— Welcome aboard. Did you find the office easily?",
      "— Yes, thanks. Where should I sit?",
      "— At that desk near the window. Your laptop is ready.",
      "— Great. Is there anything I should read first?",
      "— I'll send you the team guide and introduce you at lunch.",
      "— Thanks. I'm looking forward to getting started."
    ]
  },
  "950": {
    "milestone": 950,
    "titleKey": "storyTitle950",
    "translationKey": "storyFull950",
    "badgeKey": "badge950",
    "title": "A Team Meeting",
    "paragraphs": [
      "— Can we start with a quick update on the report?",
      "— I've finished the first part, but I'm waiting for the sales numbers.",
      "— When do you expect them?",
      "— By tomorrow morning. I can finish the report after that.",
      "— That works. Please flag any issues early.",
      "— Sure. I also found two figures that don't match.",
      "— Let's check them together after the meeting.",
      "— Good idea. I'll share the file now."
    ]
  },
  "1000": {
    "milestone": 1000,
    "titleKey": "storyTitle1000",
    "translationKey": "storyFull1000",
    "badgeKey": "badge1000",
    "title": "Shopping Online",
    "paragraphs": [
      "— Hello, I'm calling about order 5821.",
      "— Sure. What seems to be the problem?",
      "— The shoes are too small. I'd like to return them.",
      "— Would you prefer a different size or a refund?",
      "— A larger size, please. Do I need to pay for shipping?",
      "— No, the return label is free. I'll email it to you.",
      "— Great. How long will the exchange take?",
      "— Once we receive the shoes, the new pair will be sent within two days."
    ]
  },
  "1050": {
    "milestone": 1050,
    "titleKey": "storyTitle1050",
    "translationKey": "storyFull1050",
    "badgeKey": "badge1050",
    "title": "Calling Customer Support",
    "paragraphs": [
      "— Thanks for calling support. How can I help?",
      "— My internet has been very slow since yesterday.",
      "— Have you tried restarting your router?",
      "— Yes, twice. The connection comes back, then drops again.",
      "— Are the lights on the router green or red?",
      "— One is red. Does that mean there's an outage?",
      "— There is a service issue in your area. Our team is working on it.",
      "— Thanks. Can you text me when it's fixed?"
    ]
  },
  "1100": {
    "milestone": 1100,
    "titleKey": "storyTitle1100",
    "translationKey": "storyFull1100",
    "badgeKey": "badge1100",
    "title": "A Weekend Trip",
    "paragraphs": [
      "— Are we still going hiking this weekend?",
      "— Yes, but the weather looks rainy on Saturday.",
      "— Should we move the trip to Sunday?",
      "— That works for me. The trail is usually quieter then.",
      "— Do we need to book the bus in advance?",
      "— I checked; there are still seats available.",
      "— Great. I'll pack lunch and bring extra water.",
      "— Perfect. Let's meet at the station at eight."
    ]
  },
  "1150": {
    "milestone": 1150,
    "titleKey": "storyTitle1150",
    "translationKey": "storyFull1150",
    "badgeKey": "badge1150",
    "title": "Talking About the Past",
    "paragraphs": [
      "— How was your trip to the coast?",
      "— Really good, but I missed my train on the way back.",
      "— Oh no! What happened?",
      "— I got the time wrong and arrived ten minutes late.",
      "— How did you get home?",
      "— A woman at the station showed me another route.",
      "— That was kind of her. Did you have to wait long?",
      "— No, I caught a bus twenty minutes later."
    ]
  },
  "1200": {
    "milestone": 1200,
    "titleKey": "storyTitle1200",
    "translationKey": "storyFull1200",
    "badgeKey": "badge1200",
    "title": "A Job Interview",
    "paragraphs": [
      "— Thanks for coming in. Could you tell me a little about yourself?",
      "— I work as a business analyst and help teams understand user needs.",
      "— What kind of projects have you worked on?",
      "— I've worked on reporting tools and an online booking system.",
      "— What would you say is your strongest skill?",
      "— I ask clear questions and turn complex problems into practical steps.",
      "— Can you tell me about a challenge you faced?",
      "— We had a tight deadline, so I helped the team agree on priorities."
    ]
  },
  "1250": {
    "milestone": 1250,
    "titleKey": "storyTitle1250",
    "translationKey": "storyFull1250",
    "badgeKey": "badge1250",
    "title": "Future Plans and Goals",
    "paragraphs": [
      "— You've been studying English for a while, haven't you?",
      "— Yes. I understand meetings better, but speaking still takes effort.",
      "— What would you like to improve next?",
      "— I want to explain my ideas more confidently and lead discussions.",
      "— Have you thought about how to practise?",
      "— I'll join a weekly conversation group and speak up more at work.",
      "— That sounds realistic. How will you track your progress?",
      "— I'll record a short update each month and compare it with the last one."
    ]
  },
  "1300": {
    "milestone": 1300,
    "titleKey": "storyTitle1300",
    "translationKey": "storyFull1300",
    "badgeKey": "badge1300",
    "title": "A Calm Start (Present Simple)",
    "paragraphs": [
      "— What time do you usually get up?",
      "— I usually get up at seven, but I don't rush.",
      "— Do you make breakfast at home?",
      "— Yes, I make coffee and pack lunch for work.",
      "— Does your bus stop near your building?",
      "— Yes, it comes every ten minutes.",
      "— Do you like your morning routine?",
      "— I do. It helps me start the day calmly."
    ]
  },
  "1350": {
    "milestone": 1350,
    "titleKey": "storyTitle1350",
    "translationKey": "storyFull1350",
    "badgeKey": "badge1350",
    "title": "The Meeting Room (Present Continuous)",
    "paragraphs": [
      "— Hi, are you using the meeting room right now?",
      "— No, we're just leaving. You can take it.",
      "— Thanks. I'm waiting for a video call with a client.",
      "— Is your team joining from the office?",
      "— Two people are sitting next to me, and the others are working from home.",
      "— Are you sharing the presentation?",
      "— Yes, I'm opening it now.",
      "— Great. I'll ask everyone in the hallway to keep quiet."
    ]
  },
  "1400": {
    "milestone": 1400,
    "titleKey": "storyTitle1400",
    "translationKey": "storyFull1400",
    "badgeKey": "badge1400",
    "title": "The Wrong Order (Past Simple)",
    "paragraphs": [
      "— Excuse me, I think you brought me the wrong order.",
      "— I'm sorry. What did you order?",
      "— I ordered the vegetable soup and a cheese sandwich.",
      "— Did you get the chicken salad?",
      "— Yes, but I don't eat chicken.",
      "— I'll change it right away.",
      "— Thank you. How long did it take last time?",
      "— About five minutes."
    ]
  },
  "1450": {
    "milestone": 1450,
    "titleKey": "storyTitle1450",
    "translationKey": "storyFull1450",
    "badgeKey": "badge1450",
    "title": "When the Alarm Went Off (Past Continuous + Past Simple)",
    "paragraphs": [
      "— What were you doing when the alarm went off?",
      "— I was paying at the counter.",
      "— Did everyone leave the building?",
      "— Yes, the staff opened the doors and guided us outside.",
      "— Were you feeling scared?",
      "— A little, but the manager stayed calm.",
      "— What happened after that?",
      "— The fire team checked the building and said it was safe."
    ]
  },
  "1500": {
    "milestone": 1500,
    "titleKey": "storyTitle1500",
    "translationKey": "storyFull1500",
    "badgeKey": "badge1500",
    "title": "I’ll Send It Now (Will: offers, promises and quick decisions)",
    "paragraphs": [
      "— I can't find the address for tomorrow's meeting.",
      "— Don't worry. I'll send it to you now.",
      "— Thanks. Will you also share the train details?",
      "— Of course. I'll add them to the message.",
      "— I think I'll leave a little earlier.",
      "— Good idea. I'll call a taxi if it starts raining.",
      "— That helps a lot.",
      "— No problem. I'll see you tomorrow."
    ]
  },
  "1550": {
    "milestone": 1550,
    "titleKey": "storyTitle1550",
    "translationKey": "storyFull1550",
    "badgeKey": "badge1550",
    "title": "Weekend Plans (Be Going To)",
    "paragraphs": [
      "— What are you going to do this weekend?",
      "— I'm going to visit my aunt outside the city.",
      "— Are you going to drive?",
      "— No, we're going to take the train.",
      "— What are you going to do there?",
      "— We're going to cook together and walk by the lake.",
      "— That sounds lovely. Are you going to stay overnight?",
      "— Yes, I'm going to come back on Sunday."
    ]
  },
  "1600": {
    "milestone": 1600,
    "titleKey": "storyTitle1600",
    "translationKey": "storyFull1600",
    "badgeKey": "badge1600",
    "title": "The Lost Backpack (Present Perfect)",
    "paragraphs": [
      "— Have you seen a blue backpack?",
      "— Yes, someone has left one at the front desk.",
      "— Has anyone opened it?",
      "— No, we haven't touched it.",
      "— Have you contacted the owner?",
      "— Yes, I've just sent a message.",
      "— Has the owner replied yet?",
      "— Not yet, but we've kept it in a safe place."
    ]
  },
  "1650": {
    "milestone": 1650,
    "titleKey": "storyTitle1650",
    "translationKey": "storyFull1650",
    "badgeKey": "badge1650",
    "title": "A Trip to Lisbon (Present Perfect vs Past Simple)",
    "paragraphs": [
      "— Have you ever been to Lisbon?",
      "— Yes, I have. I went there last spring.",
      "— What did you like most?",
      "— I loved the old streets, and I tried a local dessert.",
      "— Have you visited the coast too?",
      "— Yes, we took a train there on our last day.",
      "— Did you enjoy the trip?",
      "— Definitely. I've wanted to go back ever since."
    ]
  },
  "1700": {
    "milestone": 1700,
    "titleKey": "storyTitle1700",
    "translationKey": "storyFull1700",
    "badgeKey": "badge1700",
    "title": "Dinner on Friday (Present Continuous for Future Arrangements)",
    "paragraphs": [
      "— Are we still meeting Anna for dinner on Friday?",
      "— Yes, we're meeting her at seven outside the station.",
      "— Is she coming straight from work?",
      "— No, she's finishing early and taking the metro.",
      "— Are you booking a table?",
      "— I've already booked one for three.",
      "— Great. What are we doing after dinner?",
      "— We're walking along the river if the weather is good."
    ]
  },
  "1750": {
    "milestone": 1750,
    "titleKey": "storyTitle1750",
    "translationKey": "storyFull1750",
    "badgeKey": "badge1750",
    "title": "If the Train Is Late (First Conditional)",
    "paragraphs": [
      "— What will we do if the train is late?",
      "— If it arrives after nine, we'll take a taxi.",
      "— Will we miss the start of the show?",
      "— We won't if we leave the station quickly.",
      "— What if the taxi gets stuck in traffic?",
      "— If that happens, I'll call the theatre and explain.",
      "— Will they hold our tickets?",
      "— Yes, they'll keep our seats for fifteen minutes."
    ]
  },
  "1800": {
    "milestone": 1800,
    "titleKey": "storyTitle1800",
    "translationKey": "storyFull1800",
    "badgeKey": "badge1800",
    "title": "The Email I Hadn't Read (Past Perfect + Past Simple)",
    "paragraphs": [
      "— Why didn't you come to the meeting yesterday?",
      "— I hadn't seen the updated invitation, so I went to the old room.",
      "— Had you checked your email?",
      "— I had, but the new message arrived while I was on the bus.",
      "— What happened when you got there?",
      "— Everyone had already moved to another floor.",
      "— Did you join them in the end?",
      "— Yes, I found the room and joined ten minutes later."
    ]
  },
  "1850": {
    "milestone": 1850,
    "titleKey": "storyTitle1850",
    "translationKey": "storyFull1850",
    "badgeKey": "badge1850",
    "title": "This Time Tomorrow (Future Continuous + Future Perfect)",
    "paragraphs": [
      "— What will you be doing this time tomorrow?",
      "— I'll be flying to Berlin for the conference.",
      "— Will you have finished the presentation by then?",
      "— Yes, I'll have sent it to the team tonight.",
      "— Will you be staying near the venue?",
      "— Yes, I'll be staying at a hotel across the street.",
      "— How long will you have been there by Friday?",
      "— By Friday, I’ll have been there for two days. Then I’ll be heading home."
    ]
  }
};

// Comprehensive grammatical words, pronouns, contractions, and story vocabulary across all 36 locales
export const FUNCTION_WORDS_MAP = {
  "aladdin": {"cs":"Aladin","de":"Aladin","en":"Aladdin","es":"Aladino","fr":"Aladdin","pl":"Aladyn","tr":"Alaaddin","it":"Aladino","ro":"Aladin","bg":"Аладин","hu":"Aladdin","el":"Αλαντίν","da":"Aladdin","lv":"Aladins","lt":"Aladinas","pt":"Aladim","sk":"Aladin","sl":"Aladin","fi":"Aladdin","hr":"Aladin","sv":"Aladdin","et":"Aladin","hi":"अलादीन","bn":"আলাদিন","ar":"علاء الدين","fa":"علاءالدین","ur":"علاؤ الدین","id":"Aladdin","vi":"Aladdin","th":"อะลาดิน","ko":"알라딘","ja":"アラジン","zh":"阿拉丁","kk":"Аладдин","ru":"Аладдин","uk":"Аладдін"},
  "jasmine": {"cs":"Jasmína","de":"Jasmin","en":"Jasmine","es":"Jazmín","fr":"Jasmine","pl":"Dżasmina","tr":"Jasmine","it":"Jasmine","ro":"Iasmina","bg":"Жасмин","hu":"Jázmin","el":"Τζάσμιν","da":"Jasmine","lv":"Jasmīna","lt":"Džesmina","pt":"Jasmine","sk":"Jazmína","sl":"Jasmīna","fi":"Jasmine","hr":"Jasmina","sv":"Jasmine","et":"Jasmine","hi":"जैस्मीन","bn":"জেসমিন","ar":"ياسمين","fa":"یاسمین","ur":"یاسمین","id":"Jasmine","vi":"Jasmine","th":"จัสมิน","ko":"자스민","ja":"ジャスミン","zh":"茉莉公主","kk":"Жасмин","ru":"Жасмин (принцесса)","uk":"Жасмін (принцеса)"},
  "sultan": {"cs":"sultán","de":"Sultan","en":"sultan, ruler","es":"sultán","fr":"sultan","pl":"sułtan","tr":"sultan","it":"sultano","ro":"sultan","bg":"султан","hu":"szultán","el":"σουλτάνος","da":"sultan","lv":"sultāns","lt":"sultonas","pt":"sultão","sk":"sultán","sl":"sultan","fi":"sultaani","hr":"sultan","sv":"sultan","et":"sultan","hi":"सुल्तान","bn":"সুলতান","ar":"سلطان","fa":"سلطان","ur":"سلطان","id":"sultan","vi":"quốc vương, sultan","th":"สุลต่าน","ko":"술탄, 군주","ja":"スルタン、君主","zh":"苏丹（国王）","kk":"сұлтан","ru":"султан, правитель","uk":"султан, правитель"},
  "genie": {"cs":"džin","de":"Dschinn, Geist","en":"genie, spirit","es":"genio","fr":"génie","pl":"dżin","tr":"cin","it":"genio","ro":"duh, geniu","bg":"джин","hu":"dzsinn","el":"τζίνι","da":"geni, ånd","lv":"džins","lt":"džinas","pt":"gênio","sk":"džin","sl":"duh, džin","fi":"henki, dzinni","hr":"duh, džin","sv":"ande, djinn","et":"džinn","hi":"जिन्न","bn":"জিন","ar":"جني","fa":"جن, غول چراغ","ur":"جن","id":"jin","vi":"thần đèn","th":"ยักษ์จีนี่","ko":"지니, 요정","ja":"魔人、ジーニー","zh":"精灵，神灯魔灵","kk":"жын","ru":"джинн, дух","uk":"джин, дух"},
  "wicked": {"cs":"zlý, zkažený","de":"böse, gemein","en":"wicked, evil","es":"malvado","fr":"malfaisant, méchant","pl":"niegodziwy, zły","tr":"kötü, hain","it":"malvagio","ro":"rău, ticălos","bg":"зъл, коварен","hu":"gonosz","el":"μοχθηρός","da":"ondskabsfuld","lv":"ļauns","lt":"piktas, klastingas","pt":"malvado","sk":"zlý, podlý","sl":"hudoben","fi":"ilkeä, paha","hr":"zao, podmukao","sv":"ondskefull","et":"õel, kuri","hi":"दुष्ट, कपटी","bn":"দুষ্ট","ar":"شرير","fa":"بدجنس, خبیث","ur":"بدکار، شریر","id":"jahat","vi":"độc ác","th":"ชั่วร้าย","ko":"사악한, 짓궂은","ja":"邪悪な、意地悪な","zh":"邪恶的，心术不正的","kk":"зұлым, зұлымдық","ru":"злой, коварный","uk":"злий, підступний"},
  "faraway": {"cs":"daleký","de":"weit entfernt","en":"faraway, distant","es":"lejano","fr":"lointain","pl":"daleki","tr":"uzak","it":"lontano","ro":"îndepărtat","bg":"далечен","hu":"távoli","el":"μακρινός","da":"fjerntliggende","lv":"tāls","lt":"tolimas","pt":"distante, longínquo","sk":"ďaleký","sl":"daleč","fi":"kaukainen","hr":"dalek","sv":"avlägsen","et":"kauge","hi":"दूर का, सुदूर","bn":"দূরবর্তী","ar":"بعيد","fa":"دور دست","ur":"دور دراز","id":"jauh","vi":"xa xôi","th":"ห่างไกล","ko":"먼, 아득한","ja":"遠い、はるかな","zh":"遥远的","kk":"алыс, шалғай","ru":"далекий, дальний","uk":"далекий"},
  "overjoyed": {"cs":"přesťastný","de":"überglücklich","en":"overjoyed, delighted","es":"encantado, rebosante de alegría","fr":"fou de joie","pl":"niezmiernie uradowany","tr":"sevinçten havalara uçmuş","it":"al settimo cielo","ro":"nespus de bucuros","bg":"превъзбуден от радост","hu":"madarat lehetett volna vele fogatni","el":"πανευτυχής","da":"overvældet af glæde","lv":"ārkārtīgi priecīgs","lt":"be galo laimingas","pt":"radiante de alegria","sk":"nesmierne šťastný","sl":"presrečen","fi":"ikionnellinen","hr":"presretan","sv":"överlycklig","et":"ülirõõmus","hi":"अत्यधिक प्रसन्न","bn":"আনন্দে আত্মহারা","ar":"مغتبط للغاية","fa":"بی‌نهایت خوشحال","ur":"بے حد خوش","id":"sangat gembira","vi":"vui mừng khôn xiết","th":"ยินดีอย่างยิ่ง","ko":"매우 기뻐하는","ja":"大喜びして","zh":"狂喜的，极高兴的","kk":"қуанышы қойнына сыймаған","ru":"вне себя от радости","uk":"в нестямі від радості"},
  "breathtaking": {"cs":"úchvatný, dechberoucí","de":"atemberaubend","en":"breathtaking, stunning","es":"impresionante","fr":"époustouflant","pl":"zapierający dech","tr":"nefes kesici","it":"mozzafiato","ro":"uluitor","bg":"спиращ дъха","hu":"lélegzetelállító","el":"συναρπαστικός","da":"betagende","lv":"aizraujošs","lt":"gniaužiantis kvapą","pt":"de tirar o fôlego","sk":"dychberúci","sl":"dih jemajoč","fi":"henkeäsalpaava","hr":"očaravajući","sv":"hänförande","et":"hingemattev","hi":"आश्चर्यजनक, दिलकश","bn":"বিস্ময়কর","ar":"يخطف الأنفاس","fa":"حیرت‌انگیز, نفس‌گیر","ur":"دم بخود کر دینے والا","id":"menakjubkan","vi":"ngoạn mục, hấp dẫn","th":"น่าทึ่งจนแทบหยุดหายใจ","ko":"숨이 멎을 듯한","ja":"息をのむような","zh":"惊人的，壮观的","kk":"таңдай қақтырарлық","ru":"захватывающий дух, потрясающий","uk":"захоплюючий дух, приголомшливий"},
  "rubies": {"cs":"rubíny","de":"Rubine","en":"rubies (gemstones)","es":"rubíes","fr":"rubis","pl":"rubiny","tr":"yakar taşlar, yakutlar","it":"rubini","ro":"rubine","bg":"рубини","hu":"rubinok","el":"ρουμπίνια","da":"rubiner","lv":"rubīni","lt":"rubinai","pt":"rubis","sk":"rubíny","sl":"rubini","fi":"rubiinit","hr":"rubini","sv":"rubiner","et":"rubiinid","hi":"माणिक्य","bn":"চুনি, পদ্মরাগমণি","ar":"ياقوت","fa":"یاقوت‌ها","ur":"یاقوت","id":"batu delima, rubi","vi":"hồng ngọc","th":"ทับทิม","ko":"루비들","ja":"ルビー","zh":"红宝石","kk":"лағыл тастар","ru":"рубины","uk":"рубіни"},
  "emeralds": {"cs":"smaragdy","de":"Smaragde","en":"emeralds (gemstones)","es":"esmeraldas","fr":"émeraudes","pl":"szmaragdy","tr":"zümrütler","it":"smeraldi","ro":"smaralde","bg":"изумруди","hu":"smaragdok","el":"σμαράγδια","da":"smaragder","lv":"smaragdi","lt":"smaragdai","pt":"esmeraldas","sk":"smaragdy","sl":"smaragdi","fi":"smaragdit","hr":"smaragdi","sv":"smaragder","et":"smaragdid","hi":"पन्ने (रत्न)","bn":"পান্না","ar":"زمرد","fa":"زمردها","ur":"زمرد","id":"zamrud","vi":"ngọc lục bảo","th":"มรกต","ko":"에메랄드들","ja":"エメラルド","zh":"祖母绿，绿宝石","kk":"зүбәржаттар","ru":"изумруды","uk":"смарагди"},
  "jewels": {"cs":"klenoty, drahokamy","de":"Juwelen","en":"jewels, gems","es":"joyas","fr":"joyaux","pl":"klejnoty","tr":"mücevherler","it":"gioielli","ro":"bijuterii, nestemate","bg":"скъпоценности","hu":"drágakövek","el":"κοσμήματα","da":"juveler","lv":"dārgakmeņi","lt":"brangakmeniai","pt":"joias","sk":"klenoty","sl":"dragulji","fi":"jalokivet","hr":"dragulji","sv":"juveler","et":"juveelid","hi":"जवाहरात, रत्न","bn":"রত্নাবলী","ar":"جواهر","fa":"جواهرات","ur":"جواہرات","id":"permata","vi":"châu báu, ngọc ngà","th":"อัญมณี","ko":"보석들","ja":"宝石、宝飾品","zh":"珠宝，宝石","kk":"асыл тастар","ru":"драгоценности","uk":"коштовності"},
  "slab": {"cs":"kamenná deska","de":"Platte, Steinplatte","en":"slab, stone block","es":"losa, placa","fr":"dalle (de pierre)","pl":"płyta kamienna","tr":"levha, taş plaka","it":"lastra (di pietra)","ro":"placă de piatră","bg":"каменна плоча","hu":"kőlap","el":"πλάκα","da":"stenplade","lv":"akmens plāksne","lt":"akmens plokštė","pt":"laje de pedra","sk":"kamenná doska","sl":"kamnita plošča","fi":"kivilaatta","hr":"kamena ploča","sv":"stenplatta","et":"kiviplaat","hi":"शिला, पटिया","bn":"পাথরের ফলক","ar":"لوح حجري","fa":"تخته سنگ","ur":"پتھر کی سل","id":"lempeng batu","vi":"phiến đá","th":"แผ่นหิน","ko":"석판, 판석","ja":"石板、厚板","zh":"石板，厚板","kk":"тас тақта","ru":"плита (каменная)","uk":"плита (кам'яна)"},
  "shouted": {"cs":"vykřikl","de":"schrie, rief","en":"shouted, yelled","es":"gritó","fr":"cria","pl":"krzyknął","tr":"bağırdı","it":"ha gridato","ro":"a strigat","bg":"извика","hu":"kiáltott","el":"φώναξε","da":"råbte","lv":"iekliedzās","lt":"sušuko","pt":"gritou","sk":"zavolal, skríkol","sl":"zavpil","fi":"huusi","hr":"povikao je","sv":"ropade","et":"hüüdis","hi":"चिल्लाया","bn":"চিৎকার করে উঠল","ar":"صرخ","fa":"فریاد زد","ur":"چلایا","id":"berteriak","vi":"đã hét lên","th":"ตะโกน","ko":"소리쳤다","ja":"叫んだ","zh":"大喊，呼喊","kk":"айқайлады","ru":"закричал","uk":"закричав"},
  "angrily": {"cs":"hněvivě","de":"wütend, zornig","en":"angrily","es":"con enojo, furiosamente","fr":"avec colère","pl":"gniewnie","tr":"öfkeyle","it":"con rabbia","ro":"cu mânie","bg":"гневно","hu":"dühösen","el":"θυμωμένα","da":"vredt","lv":"dusmīgi","lt":"piktai","pt":"com raiva, zangado","sk":"nahnevane","sl":"jezno","fi":"vihaisesti","hr":"ljutito","sv":"argt","et":"vihaselt","hi":"क्रोध से","bn":"ক্রোধভরে","ar":"بغضب","fa":"با خشم","ur":"غصے سے","id":"dengan marah","vi":"một cách giận dữ","th":"อย่างโกรธเคือง","ko":"화내며, 성나서","ja":"怒って","zh":"愤怒地，气愤地","kk":"ашуланып, ызаланып","ru":"сердито, гневно","uk":"сердито, гнівно"},
  "furious": {"cs":"rozzuřený","de":"wütend, rasend","en":"furious, enraged","es":"furioso","fr":"furieux","pl":"wściekły","tr":"öfkeden kudurmuş","it":"furioso","ro":"furios","bg":"яростен","hu":"dühöngő","el":"έξαλλος","da":"rasende","lv":"nikns, saniknots","lt":"įsiutęs","pt":"furioso","sk":"zúrivý","sl":"besen","fi":"raivostunut","hr":"bijesan","sv":"rasande","et":"raevunud","hi":"आगबबूला, अत्यंत क्रुद्ध","bn":"ক্ষিপ্ত, ক্ষোভে উন্মত্ত","ar":"غاضب جدا","fa":"بسیار خشمگین","ur":"طیش میں","id":"sangat murka","vi":"cực kỳ tức giận","th":"เดือดดาล","ko":"몹시 화가 난, 분노한","ja":"激怒した","zh":"狂怒的，暴怒的","kk":"қаһарланған, ашуға мінген","ru":"в ярости, разъяренный","uk":"розлючений, оскаженілий"},
  "blink": {"cs":"mrknutí, okamžik","de":"Augenblick, Blinzeln","en":"blink, moment","es":"pestañeo, instante","fr":"clin d’œil","pl":"mrugnięcie, okamgnienie","tr":"göz açıp kapama","it":"battito di ciglia","ro":"clipire, clipă","bg":"мигване, миг","hu":"szempillantás","el":"ριπή οφθαλμού","da":"blink, øjeblik","lv":"mirklis","lt":"mirksnis","pt":"piscar de olhos","sk":"žmurknutie, okamih","sl":"trenutek, pomežik","fi":"silmänräpäys","hr":"treptaj oka","sv":"blinkning, ögonblick","et":"silmapilk","hi":"पलक झपकना","bn":"পলক","ar":"غمضة عين","fa":"پلک زدن, چشم بر هم زدن","ur":"پلک جھپکنا","id":"kejap mata","vi":"cái chớp mắt","th":"พริบตา","ko":"눈 깜짝할 사이","ja":"まばたき、一瞬","zh":"眨眼，瞬间","kk":"қас қаққанша, көз ілеспес сәт","ru":"миг, мгновение (blink of an eye)","uk":"мить, кліпання"},
  "spout": {"cs":"hubice, nálevka","de":"Tülle, Schnauze","en":"spout (of a lamp/kettle)","es":"pico, boquilla","fr":"bec (de lampe)","pl":"dzióbek","tr":"emzik, lamba ağzı","it":"beccuccio","ro":"cioc (de lampă)","bg":"чучур, носле","hu":"csőr, kiöntő","el":"στόμιο","da":"tud","lv":"snīpis","lt":"snapelis","pt":"bico (da lâmpada)","sk":"hubica, hrdlo","sl":"drsnik, izliv","fi":"nokka","hr":"lijevak, kljun","sv":"pip","et":"tila","hi":"टोंटी","bn":"নল","ar":"فوهة","fa":"لوله, دهانه","ur":"ٹونٹی","id":"corong","vi":"vòi (đèn)","th":"พวยกา, พวยตะเกียง","ko":"주둥이 (램프의)","ja":"注ぎ口（ランプの口）","zh":"喷嘴，壶嘴（灯嘴）","kk":"шүмек (шамның)","ru":"носик (лампы)","uk":"носик (лампи)"},
  "generosity": {"cs":"štědrost","de":"Großzügigkeit","en":"generosity","es":"generosidad","fr":"générosité","pl":"hojność","tr":"cömertlik","it":"generosità","ro":"generozitate","bg":"щедрост","hu":"nagylelkűség","el":"γενναιοδωρία","da":"gavmildhed","lv":"dāsnums","lt":"dosnumas","pt":"generosidade","sk":"štedrosť","sl":"velikodušnost","fi":"anteliaisuus","hr":"velikodušnost","sv":"generositet","et":"heldus","hi":"उदारता","bn":"উদারতা","ar":"سخاء, كرم","fa":"سخاوت, بخشندگی","ur":"سخاوت","id":"kedermawanan","vi":"sự hào phóng","th":"ความโอบอ้อมอารี","ko":"관대함, 후함","ja":"寛大さ、気前のよさ","zh":"慷慨，大方","kk":"жомарттық, кеңпейілдік","ru":"щедрость, великодушие","uk":"щедрість, великодушність"},
  "disguised": {"cs":"přestrojený","de":"verkleidet","en":"disguised","es":"disfrazado","fr":"déguisé","pl":"przebrany","tr":"kılık değiştirmiş","it":"travestito","ro":"deghizat","bg":"маскиран","hu":"álruhás","el":"μεταμφιεσμένος","da":"forklædt","lv":"pārģērbies","lt":"persirengęs","pt":"disfarçado","sk":"prestrojený","sl":"preoblečen","fi":"valepukuinen","hr":"prerušen","sv":"förklädd","et":"maskeeritud","hi":"वेष बदले हुए","bn":"ছদ্মবেশী","ar":"متنكر","fa":"تغییر قیافه داده","ur":"بھیس بدلے ہوئے","id":"menyamar","vi":"cải trang","th":"ปลอมตัว","ko":"변장한","ja":"変装した","zh":"伪装的，假扮的","kk":"кейпін өзгерткен","ru":"замаскировался, переодетый","uk":"замаскувався, переодягнений"},
  "trade": {"cs":"vyměnit, směnit","de":"tauschen, handeln","en":"trade, exchange","es":"intercambiar","fr":"échanger, troquer","pl":"wymieniać, handlować","tr":"takas etmek","it":"scambiare","ro":"a schimba, a negocia","bg":"разменям, търгувам","hu":"elcserél","el":"ανταλλάσσω","da":"bytte","lv":"mainīt, tirgoties","lt":"keistis, prekiauti","pt":"trocar, negociar","sk":"vymieňať","sl":"menjati","fi":"vaihtaa","hr":"zamijeniti, trgovati","sv":"byta","et":"vahetama","hi":"अदला-बदली करना","bn":"বিনিময় করা","ar":"مقايضة, تجارة","fa":"مبادله کردن, تجارت","ur":"تبادلہ کرنا","id":"menukar, berdagang","vi":"trao đổi, đổi lấy","th":"แลกเปลี่ยน","ko":"교환하다, 거래하다","ja":"交換する、取引する","zh":"交换，以旧换新","kk":"айырбастау, алмастыру","ru":"обменивать, менять","uk":"обмінювати, міняти"},
  "africa": {"cs":"Afrika","de":"Afrika","en":"Africa","es":"África","fr":"Afrique","pl":"Afryka","tr":"Afrika","it":"Africa","ro":"Africa","bg":"Африка","hu":"Afrika","el":"Αφρική","da":"Afrika","lv":"Āfrika","lt":"Afrika","pt":"África","sk":"Afrika","sl":"Afrika","fi":"Afrikka","hr":"Afrika","sv":"Afrika","et":"Aafrika","hi":"अफ़्रीका","bn":"আফ্রিকা","ar":"إفريقيا","fa":"آفریقا","ur":"افریقہ","id":"Afrika","vi":"Châu Phi","th":"แอฟริกา","ko":"아프리카","ja":"アフリカ","zh":"非洲","kk":"Африка","ru":"Африка","uk":"Африка"},
  "heartbroken": {"cs":"se zlomeným srdcem","de":"untrostbar, gebrochenen Herzens","en":"heartbroken","es":"con el corazón roto","fr":"le cœur brisé","pl":"ze złamanym sercem","tr":"kalbi kırık","it":"con il cuore spezzato","ro":"cu inima frântă","bg":"със съкрушено сърце","hu":"megtört szívű","el":"συντετριμμένος","da":"med knust hjerte","lv":"ar salauztu sirdi","lt":"sudaužyta širdimi","pt":"de coração partido","sk":"so zlomeným srdcom","sl":"zlomljenega srca","fi":"sydän murtuneena","hr":"slomljena srca","sv":"med brustet hjärta","et":"murtud südamega","hi":"हताश, दिल टूटा हुआ","bn":"মর্মাহত","ar":"منفطر القلب","fa":"دل‌شکسته","ur":"شکستہ دل","id":"patah hati","vi":"đau lòng, tan nát cõi lòng","th":"ใจสลาย","ko":"비탄에 잠긴, 가슴이 찢어지는","ja":"ひどく悲嘆に暮れた","zh":"心碎的，悲痛欲绝的","kk":"жүрегі жараланған, қайғыдан қан жұтқан","ru":"с разбитым сердцем, убитый горем","uk":"із розбитим серцем, убитий горем"},
  "potion": {"cs":"lektvar","de":"Zaubertrank","en":"potion, draught","es":"poción","fr":"potion","pl":"mikstura, eliksir","tr":"iksir","it":"pozione","ro":"poțiune, leac","bg":"отвара, зелие","hu":"bájital","el":"μαγικό φίλτρο","da":"eliksir, mikstur","lv":"dzira","lt":"gėralas, eliksyras","pt":"poção","sk":"elixír, odvar","sl":"napoj","fi":"rohto, juoma","hr":"napitak","sv":"dryck, trolldryck","et":"nõiajook","hi":"जादुई काढ़ा","bn":"জাদুময় পানীয়","ar":"جرعة سحرية","fa":"معجون, داروی بیهوشی","ur":"جادوئی شربت","id":"ramuan","vi":"độc dược, thuốc mê","th":"ยานอนหลับ, ยาพิษวิเศษ","ko":"마법의 물약","ja":"妙薬、魔法の薬","zh":"魔药，药水","kk":"сиқырлы сусын","ru":"зелье, снадобье","uk":"зілля, напій"},
  "rightful": {"cs":"oprávněný","de":"rechtmäßig","en":"rightful, lawful","es":"legítimo","fr":"légitime","pl":"prawowity","tr":"haklı, meşru","it":"legittimo","ro":"legitim, de drept","bg":"законен, правомерен","hu":"jogos, törvényes","el":"νόμιμος","da":"retmæssig","lv":"likumīgs","lt":"teisėtas","pt":"legítimo","sk":"oprávnený, zákonitý","sl":"upravičen","fi":"oikeutettu","hr":"zakonit, pravi","sv":"rättmätig","et":"seaduslik","hi":"उचित, वैध","bn":"ন্যায্য","ar":"شرعي","fa":"برحق, قانونی","ur":"حق بجانب","id":"yang sah, berhak","vi":"chính đáng, hợp pháp","th":"อันชอบธรรม","ko":"적법한, 마땅한","ja":"正当な、当然の","zh":"合法的，正当的","kk":"заңды, құқылы","ru":"законный, причитающийся по праву","uk":"законний, належний за правом"},
  "threw": {"en":"threw, tossed","ru":"бросил, кинул","uk":"кинув, жбурнув","de":"warf","es":"lanzó, tiró","fr":"lança, jeta","pl":"rzucił","it":"ha lanciato, gettò","tr":"attı, fırlattı","pt":"jogou, lançou","ro":"a aruncat","bg":"хвърли","cs":"hodil","sk":"hodil","hu":"dobott","el":"έριξε","da":"kastede","fi":"heitti","sv":"kastade","hr":"bacio je","sl":"vrgel","et":"viskas","lt":"metė","lv":"meta, pameta","hi":"फेंका","ar":"رمى, ألقى","id":"melempar","vi":"đã ném","th":"ขว้างแล้ว","ko":"던졌다","ja":"投げた","bn":"নিক্ষেপ করেছিল","fa":"انداخت, پرتاب کرد","zh":"扔，抛","ur":"پھینکا","kk":"лақтырды"},
  "reunited": {"cs":"znovu sjednoceni","de":"wiedervereint","en":"reunited","es":"reunidos","fr":"réunis","pl":"ponownie zjednoczeni","tr":"yeniden kavuştu","it":"ricongiunti","ro":"reuniți","bg":"събрани отново","hu":"újra egyesült","el":"επανενώθηκαν","da":"genforenet","lv":"atkal apvienoti","lt":"vėl susijungę","pt":"reunidos","sk":"znova spojení","sl":"ponovno združeni","fi":"jälleen yhdessä","hr":"ponovno ujedinjeni","sv":"återförenade","et":"taasühinenud","hi":"पुनर्मिलन हुआ","bn":"পুনর্মিলিত","ar":"اجتمع شملهم","fa":"دوباره به هم رسیدند","ur":"دوبارہ مل گئے","id":"bersatu kembali","vi":"được đoàn tụ","th":"กลับมาพบกันอีกครั้ง","ko":"재회한","ja":"再会した","zh":"重聚，团聚","kk":"қайта қауышты","ru":"воссоединились","uk":"возз'єдналися"},

  "a": {"cs":"člen (jeden)","de":"Artikel (ein/eine)","en":"article (one/any)","es":"artículo (un/una)","fr":"article (un/une)","ru":"артикль (один, какой-то)","uk":"артикль (один, якийсь)","pl":"rodzajnik (jeden)","tr":"harf-i tarif (bir)","it":"articolo (un/uno/una)","ro":"articol (un/o)","bg":"член (един)","hu":"névelő (egy)","el":"άρθρο (ένας/μία)","da":"artikel (en/et)","lv":"artikuls (viens)","lt":"artikelis (vienas)","pt":"artigo (um/uma)","sk":"člen (jeden)","sl":"člen (en)","fi":"artikkeli (yksi)","hr":"član (jedan)","sv":"artikel (en/ett)","et":"artikkel (üks)","hi":"उपपद (एक/कोई)","bn":"আর্টিকেল (একটি/কোনো)","ar":"أداة نكرة (واحد/أي)","fa":"حرف تعریف (یک)","ur":"حرف تنکیر (ایک)","id":"kata sandang (sebuah)","vi":"mạo từ (một)","th":"คำนำหน้านาม (หนึ่ง)","ko":"관사 (어떤 하나의)","ja":"冠詞（ひとつの）","zh":"冠词（一个）","kk":"артикль (бір)"},
  "an": {"cs":"člen (jeden)","de":"Artikel (ein/eine)","en":"article (one/any)","es":"artículo (un/una)","fr":"article (un/une)","ru":"артикль (один, какой-то)","uk":"артикль (один, якийсь)","pl":"rodzajnik (jeden)","tr":"harf-i tarif (bir)","it":"articolo (un/uno/una)","ro":"articol (un/o)","bg":"член (един)","hu":"névelő (egy)","el":"άρθρο (ένας/μία)","da":"artikel (en/et)","lv":"artikuls (viens)","lt":"artikelis (vienas)","pt":"artigo (um/uma)","sk":"člen (jeden)","sl":"člen (en)","fi":"artikkeli (yksi)","hr":"član (jedan)","sv":"artikel (en/ett)","et":"artikkel (üks)","hi":"उपपद (एक/कोई)","bn":"আর্টিকেল (একটি/কোনো)","ar":"أداة نكرة (واحد/أي)","fa":"حرف تعریف (یک)","ur":"حرف تنکیر (ایک)","id":"kata sandang (sebuah)","vi":"mạo từ (một)","th":"คำนำหน้านาม (หนึ่ง)","ko":"관사 (어떤 하나의)","ja":"冠詞（ひとつの）","zh":"冠词（一个）","kk":"артикль (бір)"},
  "the": {"cs":"člen (ten/ta/to)","de":"Artikel (der/die/das)","en":"article (the)","es":"artículo (el/la/los/las)","fr":"article (le/la/les)","ru":"артикль (этот, конкретный)","uk":"артикль (цей, конкретний)","pl":"rodzajnik (ten/ta/to)","tr":"harf-i tarif (belirli)","it":"articolo (il/la/lo)","ro":"articol (hotărât)","bg":"определителен член (този)","hu":"névelő (a/az)","el":"άρθρο (ο/η/το)","da":"artikel (den/det)","lv":"noteiktais artikuls","lt":"žymimasis artikelis","pt":"artigo (o/a/os/as)","sk":"člen (ten/tá/to)","sl":"določni člen (ta)","fi":"määräävä artikkeli","hr":"član (taj/ta/to)","sv":"bestämd artikel (den/det)","et":"määrav artikkel","hi":"निश्चयवाचक उपपद (वही/खास)","bn":"নির্দিষ্ট আর্টিকেল (টি/টা)","ar":"أداة تعريف (الـ)","fa":"حرف تعریف مشخص","ur":"حرف تعریف (وہ/خاص)","id":"kata sandang penentu","vi":"mạo từ xác định","th":"คำนำหน้านามชี้เฉพาะ","ko":"정관사 (그)","ja":"定冠詞（その）","zh":"定冠词（这/那）","kk":"анықтауыш артикль"},
  "and": {"cs":"a, i","de":"und","en":"and","es":"y, e","fr":"et","ru":"и, а","uk":"і, й, та","pl":"i, oraz","tr":"ve","it":"e, ed","ro":"și","bg":"и","hu":"és, s","el":"και, κι","da":"og","lv":"un","lt":"ir","pt":"e","sk":"a, i","sl":"in","fi":"ja","hr":"i","sv":"och","et":"ja","hi":"और","bn":"এবং, ও","ar":"و","fa":"و","ur":"اور","id":"dan","vi":"và","th":"และ","ko":"그리고, 와/과","ja":"そして、と","zh":"和，与","kk":"және, мен"},
  "or": {"cs":"nebo","de":"oder","en":"or","es":"o, u","fr":"ou","ru":"или, либо","uk":"або, чи","pl":"lub, albo","tr":"veya, ya da","it":"o, oppure","ro":"sau, ori","bg":"или","hu":"vagy","el":"ή","da":"eller","lv":"vai","lt":"arba","pt":"ou","sk":"alebo","sl":"ali","fi":"tai, vai","hr":"ili","sv":"eller","et":"või","hi":"या, अथवा","bn":"বা, অথবা","ar":"أو","fa":"یا","ur":"یا","id":"atau","vi":"hoặc","th":"หรือ","ko":"또는, 혹은","ja":"または","zh":"或者，还是","kk":"немесе, әлде"},
  "at": {"cs":"u, při, v","de":"bei, an","en":"at","es":"en, junto a","fr":"à, chez","ru":"у, при, в","uk":"біля, при, в","pl":"przy, w, na","tr":"-de, -da, yanında","it":"a, presso","ro":"la, în","bg":"при, в","hu":"-nál/-nél, -ban/-ben","el":"σε, κοντά σε","da":"ved, på","lv":"pie, pie","lt":"prie, į","pt":"em, junto a","sk":"pri, v","sl":"pri, ob","fi":"luona, -ssa/-ssä","hr":"kod, pri","sv":"vid, på","et":"juures, -s/-l","hi":"पर, के पास","bn":"এ, তে, কাছে","ar":"في, عند","fa":"در, نزد","ur":"پر، کے پاس","id":"di, pada","vi":"tại, ở","th":"ที่, เมื่อ","ko":"~에, ~에서","ja":"〜で、〜に","zh":"在……，于……","kk":"жанында, -да/-де"},
  "by": {"cs":"u, vedle","de":"bei, neben","en":"by, near","es":"junto a, por","fr":"près de, par","ru":"у, около, возле","uk":"біля, поруч","pl":"obok, przy","tr":"yanında, tarafından","it":"vicino a, da","ro":"lângă, de către","bg":"до, покрай","hu":"mellett, által","el":"δίπλα σε, από","da":"ved, af","lv":"pie, gar","lt":"prie, šalia","pt":"junto a, por","sk":"pri, vedľa","sl":"ob, pri","fi":"vieressä, ohella","hr":"pored, kraj","sv":"vid, bredvid","et":"juures, mööda","hi":"के पास, द्वारा","bn":"দ্বারা, পাশে","ar":"بجانب, بواسطة","fa":"کنار, به وسیله","ur":"کے قریب، بذریعہ","id":"di dekat, oleh","vi":"gần, bởi","th":"โดย, ข้างๆ","ko":"~옆에, ~에 의해","ja":"〜のそばに、〜によって","zh":"在……旁边，通过","kk":"қасында, бойымен"},
  "for": {"cs":"pro","de":"für","en":"for","es":"para, por","fr":"pour","ru":"для, ради","uk":"для, заради","pl":"dla","tr":"için","it":"per","ro":"pentru","bg":"за","hu":"számára, -nak/-nek","el":"για","da":"for, til","lv":"priekš, dēļ","lt":"dėl, skirta","pt":"para, por","sk":"pre","sl":"za","fi":"varten","hr":"za","sv":"för","et":"jaoks","hi":"के लिए","bn":"জন্য","ar":"لأجل","fa":"برای","ur":"کے لیے","id":"untuk","vi":"cho, dành cho","th":"สำหรับ","ko":"~을 위해","ja":"〜のために","zh":"为了，给","kk":"үшін"},
  "in": {"cs":"v, do","de":"in","en":"in","es":"en","fr":"dans, en","ru":"в (часть суток, внутри)","uk":"у, в (всередині, час)","pl":"w, wewnątrz","tr":"içinde, -de","it":"in, all'interno","ro":"în","bg":"в","hu":"-ban/-ben","el":"μέσα σε","da":"i","lv":"iekšā, -ā","lt":"į, -e","pt":"em","sk":"v","sl":"v","fi":"-ssa/-ssä","hr":"u","sv":"i","et":"sees, -s","hi":"में, अंदर","bn":"মধ্যে, ভিতরে","ar":"في","fa":"در","ur":"میں","id":"di dalam","vi":"trong, ở trong","th":"ใน","ko":"~안에, ~에서","ja":"〜の中に、〜に","zh":"在……里","kk":"ішінде, -да/-де"},
  "of": {"cs":"z, od, o","de":"von","en":"of","es":"de","fr":"de","ru":"из, от, о (родительный падеж)","uk":"з, від, про (родовий відмінок)","pl":"z, od","tr":"-in, -ın, parçası","it":"di","ro":"de, din","bg":"на, от","hu":"-nak/-nek a, közül","el":"από, του/της","da":"af","lv":"no","lt":"iš","pt":"de","sk":"z, od","sl":"od, iz","fi":"-sta/-stä","hr":"od, iz","sv":"av","et":"-st","hi":"का, की, के","bn":"এর, দের","ar":"من","fa":"از","ur":"کا، کی، کے","id":"dari","vi":"của","th":"ของ","ko":"~의","ja":"〜の","zh":"……的","kk":"-ның/-нің, ішінен"},
  "on": {"cs":"na","de":"auf, an","en":"on","es":"sobre, en","fr":"sur","ru":"на (поверхности, день)","uk":"на (поверхні, день)","pl":"na","tr":"üzerinde","it":"su, sopra","ro":"pe","bg":"на, върху","hu":"-on/-en/-ön","el":"πάνω σε","da":"på","lv":"uz","lt":"ant","pt":"em, sobre","sk":"na","sl":"na","fi":"päällä","hr":"na","sv":"på","et":"peal, -l","hi":"पर, ऊपर","bn":"উপরে, তে","ar":"على","fa":"روی","ur":"پر","id":"di atas","vi":"trên","th":"บน","ko":"~위에, ~에","ja":"〜の上に、〜に","zh":"在……上","kk":"үстінде, -да/-де"},
  "to": {"cs":"k, do, na","de":"zu, nach","en":"to","es":"a, hacia","fr":"à, vers","ru":"к, в, до (направление)","uk":"до, в, на (напрямок)","pl":"do, ku","tr":"-e, -a, yönelme","it":"a, verso","ro":"la, către","bg":"към, до","hu":"-hoz/-hez/-höz, felé","el":"προς, σε","da":"til","lv":"uz, pie","lt":"į, pas","pt":"para, a","sk":"k, do","sl":"k, h, do","fi":"kohti, -lle","hr":"k, prema","sv":"till","et":"juurde, -sse","hi":"को, की ओर","bn":"প্রতি, দিকে","ar":"إلى","fa":"به, به سوی","ur":"کی طرف، کو","id":"ke, kepada","vi":"đến, tới","th":"ถึง, ไปยัง","ko":"~로, ~에게","ja":"〜へ、〜に","zh":"向，往，到","kk":"қарай, -ға/-ге"},
  "under": {"cs":"pod","de":"unter","en":"under","es":"debajo de, bajo","fr":"sous","ru":"под","uk":"під","pl":"pod","tr":"altında","it":"sotto","ro":"sub","bg":"под","hu":"alatt","el":"κάτω από","da":"under","lv":"zem","lt":"po","pt":"sob, debaixo de","sk":"pod","sl":"pod","fi":"alla, alle","hr":"pod, ispod","sv":"under","et":"all, alla","hi":"नीचे, के तहत","bn":"নিচে","ar":"تحت","fa":"زیر","ur":"کے نیچے","id":"di bawah","vi":"dưới","th":"ใต้, ภายใต้","ko":"~아래에","ja":"〜の下に","zh":"在……下面","kk":"астында"},
  "with": {"cs":"s, se","de":"mit","en":"with","es":"con","fr":"avec","ru":"с, вместе с","uk":"з, разом із","pl":"z, razem z","tr":"ile, birlikte","it":"con","ro":"cu","bg":"с, със","hu":"-val/-vel","el":"με","da":"med","lv":"ar","lt":"su","pt":"com","sk":"s, so","sl":"z, s","fi":"kanssa","hr":"s, sa","sv":"med","et":"koos","hi":"के साथ","bn":"সাথে, দিয়ে","ar":"مع","fa":"با","ur":"کے ساتھ","id":"dengan, bersama","vi":"với, cùng với","th":"กับ, ด้วย","ko":"~와 함께","ja":"〜と一緒に","zh":"与……一起，用","kk":"бірге, -мен/-бен"},
  "when": {"cs":"když","de":"wenn, als","en":"when","es":"cuando","fr":"quand, lorsque","ru":"когда","uk":"коли","pl":"kiedy, gdy","tr":"zaman, dığında","it":"quando","ro":"când","bg":"когато","hu":"amikor","el":"όταν","da":"når, da","lv":"kad","lt":"kai","pt":"quando","sk":"keď","sl":"ko, kadar","fi":"kun","hr":"kada, kad","sv":"när","et":"kui","hi":"जब","bn":"যখন","ar":"عندما","fa":"وقتی که","ur":"جب","id":"ketika, saat","vi":"khi","th":"เมื่อ","ko":"~할 때","ja":"〜の時","zh":"当……的时候","kk":"кезде, уақытта"},
  "he": {"cs":"on","de":"er","en":"he","es":"él","fr":"il","ru":"он","uk":"він","pl":"on","tr":"o (erkek)","it":"lui, egli","ro":"el","bg":"той","hu":"ő (férfi)","el":"αυτός","da":"han","lv":"viņš","lt":"jis","pt":"ele","sk":"on","sl":"on","fi":"hän (mies)","hr":"on","sv":"han","et":"tema (mees)","hi":"वह (पुरुष)","bn":"সে (পুরুষ)","ar":"هو","fa":"او (مرد)","ur":"وہ (مرد)","id":"dia (pria)","vi":"anh ấy, ông ấy","th":"เขา (ผู้ชาย)","ko":"그 (남성)","ja":"彼","zh":"他","kk":"ол (ер адам)"},
  "her": {"cs":"její, jí","de":"ihr, sie","en":"her","es":"su, de ella","fr":"son/sa/ses (à elle)","ru":"её, ей","uk":"її, їй","pl":"jej, ją","tr":"onun (kadın)","it":"suo, lei","ro":"ei, o","bg":"нейн, нея","hu":"övé, neki","el":"της, αυτήν","da":"hendes, hende","lv":"viņas, viņu","lt":"jos, jai","pt":"dela, a","sk":"jej, ju","sl":"njen, njo","fi":"hänen (nainen)","hr":"njezin, nju","sv":"hennes, henne","et":"tema (naine)","hi":"उसका (महिला)","bn":"তার (মহিলা)","ar":"لها, ها","fa":"او, مال او (زن)","ur":"اس کا (عورت)","id":"miliknya (wanita)","vi":"của cô ấy","th":"ของเธอ","ko":"그녀의, 그녀를","ja":"彼女の、彼女を","zh":"她的，她","kk":"оның (әйел адам)"},
  "himself": {"cs":"se, sám sebe","de":"sich selbst","en":"himself","es":"él mismo, se","fr":"lui-même, se","ru":"сам, себя","uk":"сам, себе","pl":"sam, siebie","tr":"kendisi, kendini","it":"se stesso, si","ro":"el însuși, se","bg":"себе си, сам","hu":"maga, önmaga","el":"ο ίδιος, τον εαυτό του","da":"sig selv","lv":"pats sevi","lt":"pats save","pt":"a si mesmo, ele mesmo","sk":"sám, seba","sl":"sam, se","fi":"itse, itsensä","hr":"sam, sebe","sv":"sig själv","et":"iseennast","hi":"स्वयं, खुद","bn":"নিজে, নিজেকে","ar":"نفسه, ذاته","fa":"خودش","ur":"خود، اپنے آپ کو","id":"dirinya sendiri","vi":"chính anh ấy","th":"ตัวเขาเอง","ko":"그 자신","ja":"彼自身","zh":"他自己","kk":"өзі, өзін"},
  "his": {"cs":"jeho","de":"sein","en":"his","es":"su, de él","fr":"son/sa/ses (à lui)","ru":"его","uk":"його","pl":"jego","tr":"onun (erkek)","it":"suo (di lui)","ro":"lui, său","bg":"негов","hu":"az ő (férfié)","el":"του","da":"hans","lv":"viņa","lt":"jo","pt":"dele, seu","sk":"jeho","sl":"njegov","fi":"hänen (mies)","hr":"njegov","sv":"hans","et":"tema","hi":"उसका (पुरुष)","bn":"তার (পুরুষ)","ar":"له, ـه","fa":"مال او (مرد)","ur":"اس کا","id":"miliknya (pria)","vi":"của anh ấy","th":"ของเขา","ko":"그의","ja":"彼の","zh":"他的","kk":"оның"},
  "i": {"cs":"já","de":"ich","en":"I","es":"yo","fr":"je, moi","ru":"я","uk":"я","pl":"ja","tr":"ben","it":"io","ro":"eu","bg":"аз","hu":"én","el":"εγώ","da":"jeg","lv":"es","lt":"aš","pt":"eu","sk":"ja","sl":"jaz","fi":"minä","hr":"ja","sv":"jag","et":"mina, ma","hi":"मैं","bn":"আমি","ar":"أنا","fa":"من","ur":"میں","id":"saya, aku","vi":"tôi","th":"ฉัน, ผม","ko":"나, 저","ja":"私","zh":"我","kk":"мен"},
  "it": {"cs":"to, ono","de":"es","en":"it","es":"ello, esto","fr":"il, elle, ce","ru":"оно, это","uk":"воно, це","pl":"to, ono","tr":"o (cansız/hayvan)","it":"esso, ciò","ro":"el, ea (obiect)","bg":"то","hu":"ez, az","el":"αυτό","da":"den, det","lv":"tas, tā","lt":"tai, jis/ji","pt":"ele, ela, isso","sk":"to, ono","sl":"to, ono","fi":"se","hr":"to, ono","sv":"den, det","et":"see","hi":"यह, वह","bn":"এটি, এটা","ar":"هو, هي (لغير العاقل)","fa":"آن","ur":"یہ، وہ","id":"itu","vi":"nó","th":"มัน","ko":"그것","ja":"それ","zh":"它","kk":"ол, бұл"},
  "itself": {"cs":"samo sebe","de":"sich selbst (Sache)","en":"itself","es":"sí mismo, en sí","fr":"lui-même, elle-même","ru":"само, себя","uk":"саме, себе","pl":"samo, siebie","tr":"kendisi (nesne)","it":"se stesso, di per sé","ro":"el însuși, în sine","bg":"самото то, себе си","hu":"maga, önmaga","el":"το ίδιο, αφ' εαυτού","da":"sig selv","lv":"pats sevi","lt":"pats savaime","pt":"a si mesmo, em si","sk":"samo seba","sl":"samo, se","fi":"itse, itsessään","hr":"samo, sebe","sv":"sig självt","et":"iseennast","hi":"स्वयं, अपने आप","bn":"নিজে, নিজেই","ar":"نفسه, ذاته (لغير العاقل)","fa":"خودش","ur":"خود، اپنے آپ میں","id":"dirinya sendiri","vi":"chính nó","th":"ตัวมันเอง","ko":"그것 자신","ja":"それ自身","zh":"它本身，它自己","kk":"өзі, өздігінен"},
  "myself": {"cs":"já sám, se","de":"mich selbst, mir","en":"myself","es":"yo mismo, me","fr":"moi-même, me","ru":"я сам, себя","uk":"я сам, себе","pl":"ja sam, siebie","tr":"kendim, kendimi","it":"me stesso, mi","ro":"eu însumi, mă","bg":"аз сам, себе си","hu":"magam, önmagam","el":"ο ίδιος, τον εαυτό μου","da":"mig selv","lv":"pats sevi","lt":"aš pats, mane","pt":"eu mesmo, me","sk":"ja sám, seba","sl":"jaz sam, se","fi":"itse, itseni","hr":"ja sam, sebe","sv":"mig själv","et":"iseennast","hi":"मैं खुद","bn":"আমি নিজে","ar":"نفسي, ذاتي","fa":"خودم","ur":"میں خود","id":"saya sendiri","vi":"chính tôi","th":"ตัวฉันเอง","ko":"나 자신","ja":"私自身","zh":"我自己","kk":"өзім"},
  "someone": {"cs":"někdo","de":"jemand","en":"someone","es":"alguien","fr":"quelqu'un","ru":"кто-то, кто-нибудь","uk":"хтось, хто-небудь","pl":"ktoś","tr":"biri, birisi","it":"qualcuno","ro":"cineva","bg":"някой","hu":"valaki","el":"κάποιος","da":"nogen","lv":"kāds","lt":"kažkas","pt":"alguém","sk":"niekto","sl":"nekdo","fi":"joku","hr":"netko","sv":"någon","et":"keegi","hi":"कोई व्यक्ति","bn":"কেউ একজন","ar":"شخص ما","fa":"کسی","ur":"کوئی","id":"seseorang","vi":"ai đó","th":"บางคน","ko":"어떤 사람, 누군가","ja":"誰か","zh":"某人，有人","kk":"біреу, әлдекім"},
  "their": {"cs":"jejich","de":"ihr, ihre","en":"their","es":"su, de ellos","fr":"leur, leurs","ru":"их","uk":"їхній, їх","pl":"ich","tr":"onların","it":"loro","ro":"lor","bg":"техен","hu":"az ő (többes szám)","el":"τους","da":"deres","lv":"viņu","lt":"jų","pt":"deles, seus","sk":"ich","sl":"njihov","fi":"heidän","hr":"njihov","sv":"deras","et":"nende","hi":"उनका","bn":"তাদের","ar":"لهم, ـهم","fa":"مال آنها","ur":"ان کا","id":"milik mereka","vi":"của họ","th":"ของพวกเขา","ko":"그들의","ja":"彼らの","zh":"他们的","kk":"олардың"},
  "they": {"cs":"oni","de":"sie (Plural)","en":"they","es":"ellos, ellas","fr":"ils, elles","ru":"они","uk":"вони","pl":"oni, one","tr":"onlar","it":"loro, essi","ro":"ei, ele","bg":"те","hu":"ők","el":"αυτοί, αυτές","da":"de","lv":"viņi, viņas","lt":"jie, jos","pt":"eles, elas","sk":"oni","sl":"oni","fi":"he, ne","hr":"oni","sv":"de","et":"nemad","hi":"वे, लोग","bn":"তারা","ar":"هم, هن","fa":"آنها","ur":"وہ لوگ","id":"mereka","vi":"họ, chúng","th":"พวกเขา","ko":"그들","ja":"彼ら","zh":"他们，它们","kk":"олар"},
  "we": {"cs":"my","de":"wir","en":"we","es":"nosotros","fr":"nous","ru":"мы","uk":"ми","pl":"my","tr":"biz","it":"noi","ro":"noi","bg":"ние","hu":"mi","el":"εμείς","da":"vi","lv":"mēs","lt":"mes","pt":"nós","sk":"my","sl":"mi","fi":"me","hr":"mi","sv":"vi","et":"meie, me","hi":"हम","bn":"আমরা","ar":"نحن","fa":"ما","ur":"ہم","id":"kami, kita","vi":"chúng tôi, chúng ta","th":"พวกเรา","ko":"우리","ja":"私たち","zh":"我们","kk":"біз"},
  "you": {"cs":"ty, vy","de":"du, Sie, ihr","en":"you","es":"tú, usted, vosotros","fr":"tu, vous","ru":"ты, вы","uk":"ти, ви","pl":"ty, wy","tr":"sen, siz","it":"tu, voi, Lei","ro":"tu, voi","bg":"ти, вие","hu":"te, ti, ön","el":"εσύ, εσείς","da":"du, I, De","lv":"tu, jūs","lt":"tu, jūs","pt":"você, vocês, tu","sk":"ty, vy","sl":"ti, vi","fi":"sinä, te","hr":"ti, vi","sv":"du, ni","et":"sina, teie","hi":"आप, तुम","bn":"তুমি, আপনি","ar":"أنت, أنتم","fa":"تو, شما","ur":"آپ، تم","id":"kamu, anda","vi":"bạn, các bạn","th":"คุณ, เธอ","ko":"너, 당신","ja":"あなた","zh":"你，您，你们","kk":"сен, сіз, сендер"},
  "yourself": {"cs":"ty sám, se","de":"du selbst, dich","en":"yourself","es":"tú mismo, te","fr":"toi-même, vous-même","ru":"ты сам, себя","uk":"ти сам, себе","pl":"ty sam, siebie","tr":"kendin, kendini","it":"te stesso, ti","ro":"tu însuți, te","bg":"ти сам, себе си","hu":"magad, önmagad","el":"ο ίδιος, τον εαυτό σου","da":"dig selv","lv":"pats sevi","lt":"tu pats, tave","pt":"você mesmo, te","sk":"ty sám, seba","sl":"ti sam, se","fi":"itse, itsesi","hr":"ti sam, sebe","sv":"dig själv","et":"sina ise, ennast","hi":"तुम खुद, अपने आप","bn":"তুমি নিজে","ar":"نفسك","fa":"خودت","ur":"تم خود","id":"dirimu sendiri","vi":"chính bạn","th":"ตัวคุณเอง","ko":"너 자신","ja":"あなた自身","zh":"你自己","kk":"өзің"},
  "are": {"cs":"jsou, jste","de":"sind, bist, seid","en":"are (to be)","es":"son, están","fr":"sont, êtes","ru":"есть, являются","uk":"є, знаходяться","pl":"są, jesteście","tr":"-dir, -lar (olmak)","it":"sono, siete","ro":"sunt, sunteți","bg":"са, сте","hu":"vannak, vagytok","el":"είναι, είστε","da":"er","lv":"ir, esat","lt":"yra, esate","pt":"são, estão","sk":"sú, ste","sl":"so, ste","fi":"ovat, olette","hr":"su, jeste","sv":"är","et":"on, olete","hi":"हैं, हो","bn":"হয়, আছ","ar":"تكون, يكونون","fa":"هستند, هستید","ur":"ہیں، ہو","id":"adalah","vi":"là, ở","th":"เป็น, อยู่, คือ","ko":"~이다, ~있다","ja":"〜である、いる","zh":"是，在","kk":"болып табылады"},
  "is": {"cs":"je","de":"ist","en":"is (to be)","es":"es, está","fr":"est","ru":"есть, является","uk":"є, знаходиться","pl":"jest","tr":"-dir (olmak)","it":"è","ro":"este, e","bg":"е","hu":"van","el":"είναι","da":"er","lv":"ir","lt":"yra","pt":"é, está","sk":"je","sl":"je","fi":"on","hr":"je","sv":"är","et":"on","hi":"है","bn":"হয়, আছে","ar":"هو, هي, يكون","fa":"است, هست","ur":"ہے","id":"adalah","vi":"là, ở","th":"เป็น, อยู่, คือ","ko":"~이다, ~있다","ja":"〜である、いる","zh":"是，在","kk":"болып табылады"},
  "was": {"cs":"byl, byla, bylo","de":"war","en":"was (to be)","es":"era, fue, estaba","fr":"était, fut","ru":"был, была, было","uk":"був, була, було","pl":"był, była, było","tr":"idi, oldu","it":"era, fu, è stato","ro":"a fost, era","bg":"беше, бил","hu":"volt","el":"ήταν","da":"var","lv":"bija","lt":"buvo","pt":"era, foi, estava","sk":"bol, bola, bolo","sl":"je bil, bila","fi":"oli","hr":"bio, bila, bilo","sv":"var","et":"oli","hi":"था, थी","bn":"ছিল","ar":"كان, كانت","fa":"بود","ur":"تھا، تھی","id":"dulu adalah","vi":"đã là, đã ở","th":"เคยเป็น, อยู่","ko":"~이었다, 있었다","ja":"〜だった、いた","zh":"曾经是，在过","kk":"болды"},
  "can't": {"cs":"nemohu, nelze","de":"kann nicht","en":"can't (cannot)","es":"no puedo","fr":"ne peux pas","ru":"не могу, нельзя","uk":"не можу, не можна","pl":"nie mogę","tr":"yapamam","it":"non posso","ro":"nu pot","bg":"не мога","hu":"nem tud","el":"δεν μπορώ","da":"kan ikke","lv":"nevaru","lt":"negaliu","pt":"não posso","sk":"nemôžem","sl":"ne morem","fi":"en voi","hr":"ne mogu","sv":"kan inte","et":"ei saa","hi":"नहीं कर सकता","bn":"পারিনা","ar":"لا أستطيع","fa":"نمی‌توانم","ur":"نہیں کر سکتا","id":"tidak bisa","vi":"không thể","th":"ไม่สามารถ","ko":"할 수 없다","ja":"〜できない","zh":"不能，无法","kk":"істей алмаймын"},
  "didn't": {"cs":"ne- (minulost)","de":"nicht (Vergangenheit)","en":"didn't (did not)","es":"no (pasado)","fr":"n'a pas","ru":"не (в прошлом)","uk":"не (в минулому)","pl":"nie (w przeszłości)","tr":"yapmadı","it":"non (passato)","ro":"nu a (trecut)","bg":"не (минало време)","hu":"nem (múlt idő)","el":"δεν (παρελθόν)","da":"gjorde ikke","lv":"ne- (pagātnē)","lt":"ne- (praeityje)","pt":"não (passado)","sk":"ne- (minulosť)","sl":"ni (preteklost)","fi":"ei (menneisyydessä)","hr":"nije (prošlost)","sv":"gjorde inte","et":"ei (minevikus)","hi":"नहीं किया","bn":"করেনি","ar":"لم يفعل","fa":"انجام نداد","ur":"نہیں کیا","id":"tidak (lampau)","vi":"đã không","th":"ไม่ได้","ko":"~하지 않았다","ja":"〜しなかった","zh":"没有（过去式否定）","kk":"істемеді"},
  "hadn't": {"cs":"neměl (minulost)","de":"hatte nicht","en":"hadn't (had not)","es":"no había","fr":"n'avait pas","ru":"не имел, не","uk":"не мав, не","pl":"nie miał (zaprzeszły)","tr":"yapmamıştı","it":"non aveva","ro":"nu avusese","bg":"нямаше","hu":"nem volt neki","el":"δεν είχε","da":"havde ikke","lv":"nebija","lt":"neturėjo","pt":"não tinha","sk":"nemal","sl":"ni imel","fi":"ei ollut","hr":"nije imao","sv":"hade inte","et":"ei olnud","hi":"नहीं था","bn":"ছিল না","ar":"لم يكن قد","fa":"نداشته بود","ur":"نہیں تھا","id":"belum sempat","vi":"đã chưa từng","th":"ไม่ได้มี","ko":"~하지 않았었다","ja":"〜していなかった","zh":"还没（过去完成否定）","kk":"болмаған еді"},
  "haven't": {"cs":"nemám, ještě ne","de":"habe nicht","en":"haven't (have not)","es":"no he, no tengo","fr":"n'ai pas","ru":"не имею, еще не","uk":"не маю, ще не","pl":"nie mam","tr":"yapmadım, yok","it":"non ho","ro":"nu am","bg":"нямам","hu":"még nem","el":"δεν έχω","da":"har ikke","lv":"nav","lt":"neturiu","pt":"não tenho","sk":"nemám","sl":"nimam","fi":"ei ole","hr":"nemam","sv":"har inte","et":"ei ole","hi":"नहीं किया है","bn":"করিনি","ar":"لم أفعل بعد","fa":"انجام نداده‌ام","ur":"نہیں کیا ہے","id":"belum, tidak punya","vi":"chưa, không có","th":"ยังไม่ได้","ko":"~하지 않았다, 없다","ja":"まだ〜していない","zh":"还没有，没有","kk":"әлі істемедім"},
  "isn't": {"cs":"není","de":"ist nicht","en":"isn't (is not)","es":"no es, no está","fr":"n'est pas","ru":"не является, не","uk":"не є, не","pl":"nie jest","tr":"değildir","it":"non è","ro":"nu este","bg":"не е","hu":"nem","el":"δεν είναι","da":"er ikke","lv":"nav","lt":"nėra","pt":"não é, não está","sk":"nie je","sl":"ni","fi":"ei ole","hr":"nije","sv":"är inte","et":"ei ole","hi":"नहीं है","bn":"নয়, নেই","ar":"ليس","fa":"نیست","ur":"نہیں ہے","id":"bukan, tidak","vi":"không phải","th":"ไม่ใช่","ko":"~이 아니다","ja":"〜ではない","zh":"不是","kk":"емес"},
  "it's": {"cs":"to je","de":"es ist","en":"it's (it is)","es":"es, está","fr":"c'est","ru":"это","uk":"це","pl":"to jest","tr":"o ...dır","it":"è, questo è","ro":"este","bg":"то е","hu":"ez","el":"είναι","da":"det er","lv":"tas ir","lt":"tai yra","pt":"é, isso é","sk":"to je","sl":"to je","fi":"se on","hr":"to je","sv":"det är","et":"see on","hi":"यह है","bn":"এটা হয়","ar":"إنه","fa":"این است","ur":"یہ ہے","id":"ini adalah","vi":"nó là","th":"มันคือ","ko":"그것은 ~이다","ja":"それは〜です","zh":"它是","kk":"бұл"},
  "let's": {"cs":"pojďme","de":"lass uns","en":"let's (let us)","es":"vamos a","fr":"allons","ru":"давайте","uk":"давайте, нумо","pl":"chodźmy, zróbmy","tr":"haydi, yapalım","it":"facciamo, andiamo","ro":"hai să","bg":"нека","hu":"gyerünk","el":"ας","da":"lad os","lv":"darīsim","lt":"padarykime","pt":"vamos","sk":"poďme","sl":"dajmo","fi":"tehdäänpä","hr":"hajdemo","sv":"låt oss","et":"teeme","hi":"चलो करें","bn":"চলুন","ar":"دعنا","fa":"بیا","ur":"آؤ کریں","id":"mari kita","vi":"chúng ta hãy","th":"พวกเรามา...กันเถอะ","ko":"~하자","ja":"〜しましょう","zh":"让我们","kk":"қанекей"},
  "she's": {"cs":"ona je","de":"sie ist","en":"she's (she is)","es":"ella es, está","fr":"elle est","ru":"она","uk":"вона","pl":"ona jest","tr":"o (kadın)","it":"lei è","ro":"ea este","bg":"тя е","hu":"ő van","el":"αυτή είναι","da":"hun er","lv":"viņa ir","lt":"ji yra","pt":"ela é, está","sk":"ona je","sl":"ona je","fi":"hän on (nainen)","hr":"ona je","sv":"hon är","et":"tema on","hi":"वह है (महिला)","bn":"সে হয় (মহিলা)","ar":"هي تكون","fa":"او هست (زن)","ur":"وہ ہے (عورت)","id":"dia adalah (wanita)","vi":"cô ấy là","th":"เธอคือ","ko":"그녀는 ~이다","ja":"彼女は〜です","zh":"她是","kk":"ол (әйел адам)"},
  "there's": {"cs":"tam je","de":"es gibt","en":"there's (there is)","es":"hay","fr":"il y a","ru":"там есть, имеется","uk":"там є, існує","pl":"tam jest, znajduje się","tr":"var, orada","it":"c'è","ro":"există, este","bg":"има","hu":"van ott","el":"υπάρχει","da":"der er","lv":"tur ir","lt":"ten yra","pt":"há, existe","sk":"tam je","sl":"tam je","fi":"siellä on","hr":"tamo je","sv":"det finns","et":"seal on","hi":"वहाँ है","bn":"সেখানে আছে","ar":"هناك","fa":"آن‌جا هست","ur":"وہاں ہے","id":"ada di sana","vi":"có ở đó","th":"มีอยู่ที่นั่น","ko":"거기에 ~가 있다","ja":"そこに〜がある","zh":"那里有","kk":"онда бар"},
  "they'll": {"cs":"oni budou","de":"sie werden","en":"they'll (they will)","es":"ellos van a","fr":"ils vont","ru":"они будут","uk":"вони будуть","pl":"oni będą","tr":"onlar yapacak","it":"loro faranno","ro":"ei vor","bg":"те ще","hu":"ők fognak","el":"αυτοί θα","da":"de vil","lv":"viņi būs","lt":"jie bus","pt":"eles vão","sk":"oni budú","sl":"oni bodo","fi":"he aikovat","hr":"oni će","sv":"de kommer att","et":"nemad teevad","hi":"वे करेंगे","bn":"তারা করবে","ar":"سوف يفعلون","fa":"آنها انجام خواهند داد","ur":"وہ کریں گے","id":"mereka akan","vi":"họ sẽ","th":"พวกเขาจะ","ko":"그들이 ~할 것이다","ja":"彼らは〜するだろう","zh":"他们将会","kk":"олар жасайды"},
  "they're": {"cs":"oni jsou","de":"sie sind","en":"they're (they are)","es":"ellos son, están","fr":"ils sont","ru":"они","uk":"вони","pl":"oni są","tr":"onlar","it":"loro sono","ro":"ei sunt","bg":"те са","hu":"ők vannak","el":"αυτοί είναι","da":"de er","lv":"viņi ir","lt":"jie yra","pt":"eles são, estão","sk":"oni sú","sl":"oni so","fi":"he ovat","hr":"oni su","sv":"de är","et":"nemad on","hi":"वे हैं","bn":"তারা হয়","ar":"هم يكونون","fa":"آنها هستند","ur":"وہ ہیں","id":"mereka adalah","vi":"họ là","th":"พวกเขาคือ","ko":"그들은 ~이다","ja":"彼らは〜です","zh":"他们是","kk":"олар"},
  "we'll": {"cs":"my budeme","de":"wir werden","en":"we'll (we will)","es":"nosotros vamos a","fr":"nous allons","ru":"мы будем, сделаем","uk":"ми будемо, зробимо","pl":"my będziemy","tr":"biz yapacağız","it":"noi faremo","ro":"noi vom","bg":"ние ще","hu":"mi fogunk","el":"εμείς θα","da":"vi vil","lv":"mēs būsim","lt":"mes būsime","pt":"nós vamos","sk":"my budeme","sl":"mi bomo","fi":"me aiomme","hr":"mi ćemo","sv":"vi ska","et":"meie teeme","hi":"हम करेंगे","bn":"আমরা করব","ar":"سوف نفعل","fa":"ما انجام خواهیم داد","ur":"ہم کریں گے","id":"kami akan","vi":"chúng tôi sẽ","th":"พวกเราจะ","ko":"우리가 ~할 것이다","ja":"私たちは〜します","zh":"我们将，我们会","kk":"біз жасаймыз"},
  "we're": {"cs":"my jsme","de":"wir sind","en":"we're (we are)","es":"nosotros somos, estamos","fr":"nous sommes","ru":"мы","uk":"ми","pl":"my jesteśmy","tr":"biziz","it":"noi siamo","ro":"noi suntem","bg":"ние сме","hu":"mi vagyunk","el":"εμείς είμαστε","da":"vi er","lv":"mēs esam","lt":"mes esame","pt":"nós somos, estamos","sk":"my sme","sl":"mi smo","fi":"me olemme","hr":"mi smo","sv":"vi är","et":"meie oleme","hi":"हम हैं","bn":"আমরা হই","ar":"نحن نكون","fa":"ما هستیم","ur":"ہم ہیں","id":"kami adalah","vi":"chúng tôi là","th":"พวกเราคือ","ko":"우리는 ~이다","ja":"私たちは〜です","zh":"我们是","kk":"біз"},
  "we've": {"cs":"my máme","de":"wir haben","en":"we've (we have)","es":"nosotros hemos, tenemos","fr":"nous avons","ru":"у нас есть, мы","uk":"у нас є, ми","pl":"mamy","tr":"yaptık","it":"noi abbiamo","ro":"noi am","bg":"ние имаме","hu":"nekünk van","el":"εμείς έχουμε","da":"vi har","lv":"mums ir","lt":"mes turime","pt":"nós temos","sk":"my máme","sl":"mi imamo","fi":"meillä on","hr":"mi imamo","sv":"vi har","et":"meil on","hi":"हमने किया है","bn":"আমরা করেছি","ar":"لقد فعلنا","fa":"ما انجام داده‌ایم","ur":"ہم نے کیا ہے","id":"kami telah","vi":"chúng tôi đã","th":"พวกเราได้","ko":"우리는 ~했다","ja":"私たちは〜しました","zh":"我们已经","kk":"бізде бар"},
  "what's": {"cs":"co je","de":"was ist","en":"what's (what is)","es":"qué es","fr":"qu'est-ce que","ru":"что такое","uk":"що таке","pl":"co to jest","tr":"ne, nedir","it":"cos'è","ro":"ce este","bg":"какво е","hu":"mi az","el":"τι είναι","da":"hvad er","lv":"kas ir","lt":"kas yra","pt":"o que é","sk":"čo je","sl":"kaj je","fi":"mitä on","hr":"što je","sv":"vad är","et":"mis on","hi":"क्या है","bn":"কী হয়","ar":"ما هو","fa":"چیست","ur":"کیا ہے","id":"apa itu","vi":"cái gì","th":"อะไรคือ","ko":"무엇인가","ja":"何ですか","zh":"什么是","kk":"не ол"},
  "you're": {"cs":"ty jsi, vy jste","de":"du bist, Sie sind","en":"you're (you are)","es":"tú eres, usted es","fr":"tu es, vous êtes","ru":"ты, вы","uk":"ти, ви","pl":"ty jesteś, wy jesteście","tr":"sensin, sizsiniz","it":"tu sei, voi siete","ro":"tu ești, voi sunteți","bg":"ти си, вие сте","hu":"te vagy, ti vagytok","el":"εσύ είσαι","da":"du er","lv":"tu esi, jūs esat","lt":"tu esi, jūs esate","pt":"você é, está","sk":"ty si, vy ste","sl":"ti si, vi ste","fi":"sinä olet","hr":"ti si, vi jeste","sv":"du är","et":"sina oled","hi":"आप हैं, तुम हो","bn":"তুমি হও","ar":"أنت تكون","fa":"تو هستی","ur":"آپ ہیں","id":"kamu adalah","vi":"bạn là","th":"คุณคือ","ko":"너는 ~이다","ja":"あなたは〜です","zh":"你是，你们是","kk":"сенсің, сізсіз"},
  "you've": {"cs":"ty máš, vy máte","de":"du hast, Sie haben","en":"you've (you have)","es":"tú has, tienes","fr":"tu as, vous avez","ru":"у тебя есть, вы","uk":"у тебе є, ви","pl":"masz","tr":"yaptın","it":"tu hai","ro":"tu ai, ați","bg":"ти имаш","hu":"neked van","el":"εσύ έχεις","da":"du har","lv":"tev ir","lt":"tu turi","pt":"você tem","sk":"ty máš","sl":"ti imaš","fi":"sinulla on","hr":"ti imaš","sv":"du har","et":"sul on","hi":"तुमने किया है","bn":"তুমি করেছ","ar":"لقد فعلت","fa":"تو انجام داده‌ای","ur":"آپ نے کیا ہے","id":"kamu telah","vi":"bạn đã","th":"คุณได้","ko":"너는 ~했다","ja":"あなたは〜しました","zh":"你已经","kk":"сенде бар"},
  "i'd": {"cs":"já bych","de":"ich würde","en":"I'd (I would / I had)","es":"yo quisiera, yo habría","fr":"j'aimerais","ru":"я бы, я","uk":"я б, я","pl":"ja bym","tr":"isterdim, yapardım","it":"io vorrei","ro":"aș vrea","bg":"аз бих","hu":"én szeretnék","el":"εγώ θα","da":"jeg ville","lv":"es vēlētos","lt":"aš norėčiau","pt":"eu gostaria","sk":"ja by som","sl":"jaz bi","fi":"haluaisin","hr":"ja bih","sv":"jag skulle","et":"ma tahaksin","hi":"मैं चाहूँगा","bn":"আমি চাইতাম","ar":"أود, كنت قد","fa":"من می‌خواستم","ur":"میں چاہوں گا","id":"saya ingin","vi":"tôi muốn","th":"ฉันอยากจะ","ko":"나는 ~하고 싶다","ja":"私は〜したい","zh":"我想，我会","kk":"мен қалар едім"},
  "i'll": {"cs":"já budu","de":"ich werde","en":"I'll (I will)","es":"yo voy a","fr":"je vais","ru":"я буду, я сделаю","uk":"я буду, я зроблю","pl":"ja będę","tr":"ben yapacağım","it":"io farò","ro":"eu voi","bg":"аз ще","hu":"én fogok","el":"εγώ θα","da":"jeg vil","lv":"es būšu","lt":"aš būsiu","pt":"eu vou","sk":"ja budem","sl":"jaz bom","fi":"minä aion","hr":"ja ću","sv":"jag ska","et":"ma teen","hi":"मैं करूँगा","bn":"আমি করব","ar":"سوف أفعل","fa":"من انجام خواهم داد","ur":"میں کروں گا","id":"saya akan","vi":"tôi sẽ","th":"ฉันจะ","ko":"내가 ~하겠다","ja":"私が〜します","zh":"我将，我会","kk":"мен істеймін"},
  "i'm": {"cs":"já jsem","de":"ich bin","en":"I'm (I am)","es":"yo soy, estoy","fr":"je suis","ru":"я","uk":"я","pl":"jestem","tr":"ben","it":"io sono","ro":"eu sunt","bg":"аз съм","hu":"én vagyok","el":"εγώ είμαι","da":"jeg er","lv":"es esmu","lt":"aš esu","pt":"eu sou, estou","sk":"ja som","sl":"jaz sem","fi":"olen","hr":"ja sam","sv":"jag är","et":"ma olen","hi":"मैं हूँ","bn":"আমি হই","ar":"أنا","fa":"من هستم","ur":"میں ہوں","id":"saya adalah","vi":"tôi là","th":"ฉันคือ","ko":"나는 ~이다","ja":"私は〜です","zh":"我是","kk":"мен"},
  "i've": {"cs":"já mám","de":"ich habe","en":"I've (I have)","es":"yo he, tengo","fr":"j'ai","ru":"у меня есть, я","uk":"у мене є, я","pl":"mam","tr":"yaptım","it":"io ho","ro":"eu am","bg":"аз имам","hu":"nekem van","el":"εγώ έχω","da":"jeg har","lv":"man ir","lt":"aš turiu","pt":"eu tenho","sk":"ja mám","sl":"jaz imam","fi":"minulla on","hr":"ja imam","sv":"jag har","et":"mul on","hi":"मैंने किया है","bn":"আমার আছে","ar":"لقد فعلت","fa":"من انجام داده‌ام","ur":"میں نے کیا ہے","id":"saya telah","vi":"tôi đã","th":"ฉันได้","ko":"나는 ~했다","ja":"私は〜しました","zh":"我已经","kk":"менде бар"},
  "anna": {"ru":"Анна (имя)","uk":"Анна (ім'я)","en":"Anna","de":"Anna","es":"Anna","fr":"Anna","pl":"Anna","tr":"Anna","it":"Anna","ro":"Anna","bg":"Анна","hu":"Anna","el":"Άννα","da":"Anna","lv":"Anna","lt":"Anna","pt":"Anna","sk":"Anna","sl":"Anna","fi":"Anna","hr":"Anna","cs":"Anna","sv":"Anna","et":"Anna","hi":"ऐना","bn":"অ্যানা","ar":"آنّا","fa":"آنا","ur":"اینا","id":"Anna","vi":"Anna","th":"แอนนา","ko":"안나","ja":"アンナ","zh":"安娜","kk":"Анна"},
  "ben": {"ru":"Бен (имя)","uk":"Бен (ім'я)","en":"Ben","de":"Ben","es":"Ben","fr":"Ben","pl":"Ben","tr":"Ben","it":"Ben","ro":"Ben","bg":"Бен","hu":"Ben","el":"Μπεν","da":"Ben","lv":"Ben","lt":"Ben","pt":"Ben","sk":"Ben","sl":"Ben","fi":"Ben","hr":"Ben","cs":"Ben","sv":"Ben","et":"Ben","hi":"बेन","bn":"বেন","ar":"بين","fa":"بن","ur":"بین","id":"Ben","vi":"Ben","th":"เบน","ko":"벤","ja":"ベン","zh":"本","kk":"Бен"},
  "berlin": {"ru":"Берлин","uk":"Берлін","en":"Berlin","de":"Berlin","es":"Berlin","fr":"Berlin","pl":"Berlin","tr":"Berlin","it":"Berlin","ro":"Berlin","bg":"Берлин","hu":"Berlin","el":"Βερολίνο","da":"Berlin","lv":"Berlin","lt":"Berlin","pt":"Berlin","sk":"Berlin","sl":"Berlin","fi":"Berlin","hr":"Berlin","cs":"Berlin","sv":"Berlin","et":"Berlin","hi":"बर्लिन","bn":"বার্লিন","ar":"برلين","fa":"برلین","ur":"برلن","id":"Berlin","vi":"Berlin","th":"เบอร์ลิน","ko":"베를린","ja":"ベルリン","zh":"柏林","kk":"Берлин"},
  "biwa": {"ru":"Бива (озеро)","uk":"Біва (озеро)","en":"Biwa","de":"Biwa","es":"Biwa","fr":"Biwa","pl":"Biwa","tr":"Biwa","it":"Biwa","ro":"Biwa","bg":"Бива (езеро)","hu":"Biwa","el":"Μπίβα (λίμνη)","da":"Biwa","lv":"Biwa","lt":"Biwa","pt":"Biwa","sk":"Biwa","sl":"Biwa","fi":"Biwa","hr":"Biwa","cs":"Biwa","sv":"Biwa","et":"Biwa","hi":"बीवा (झील)","bn":"বিওয়া (হ্রদ)","ar":"بيوا (بحيرة)","fa":"بیوا","ur":"بیوا","id":"Biwa","vi":"Biwa","th":"บิวะ (ทะเลสาบ)","ko":"비와호","ja":"琵琶湖","zh":"琵琶湖","kk":"Бива (көл)"},
  "brighton": {"ru":"Брайтон (город)","uk":"Брайтон (місто)","en":"Brighton","de":"Brighton","es":"Brighton","fr":"Brighton","pl":"Brighton","tr":"Brighton","it":"Brighton","ro":"Brighton","bg":"Брайтън","hu":"Brighton","el":"Μπράιτον","da":"Brighton","lv":"Brighton","lt":"Brighton","pt":"Brighton","sk":"Brighton","sl":"Brighton","fi":"Brighton","hr":"Brighton","cs":"Brighton","sv":"Brighton","et":"Brighton","hi":"ब्राइटन","bn":"ব্রাইটন","ar":"برايتون","fa":"برایتون","ur":"برائٹن","id":"Brighton","vi":"Brighton","th":"ไบรตัน","ko":"브라이턴","ja":"ブライトン","zh":"布莱顿","kk":"Брайтон"},
  "daniel": {"ru":"Даниэль (имя)","uk":"Даніель (ім'я)","en":"Daniel","de":"Daniel","es":"Daniel","fr":"Daniel","pl":"Daniel","tr":"Daniel","it":"Daniel","ro":"Daniel","bg":"Даниел","hu":"Daniel","el":"Ντάνιελ","da":"Daniel","lv":"Daniel","lt":"Daniel","pt":"Daniel","sk":"Daniel","sl":"Daniel","fi":"Daniel","hr":"Daniel","cs":"Daniel","sv":"Daniel","et":"Daniel","hi":"डैनियल","bn":"ড্যানিয়েল","ar":"دانيال","fa":"دانیال","ur":"ڈینیل","id":"Daniel","vi":"Daniel","th":"แดเนียล","ko":"대니얼","ja":"ダニエル","zh":"丹尼尔","kk":"Даниэль"},
  "emma": {"ru":"Эмма (имя)","uk":"Емма (ім'я)","en":"Emma","de":"Emma","es":"Emma","fr":"Emma","pl":"Emma","tr":"Emma","it":"Emma","ro":"Emma","bg":"Ема","hu":"Emma","el":"Έμμα","da":"Emma","lv":"Emma","lt":"Emma","pt":"Emma","sk":"Emma","sl":"Emma","fi":"Emma","hr":"Emma","cs":"Emma","sv":"Emma","et":"Emma","hi":"एम्मा","bn":"এমা","ar":"إيما","fa":"اما","ur":"ایما","id":"Emma","vi":"Emma","th":"เอ็มม่า","ko":"엠마","ja":"エマ","zh":"艾玛","kk":"Эмма"},
  "fujiwara": {"ru":"Фудзивара","uk":"Фудзівара","en":"Fujiwara","de":"Fujiwara","es":"Fujiwara","fr":"Fujiwara","pl":"Fujiwara","tr":"Fujiwara","it":"Fujiwara","ro":"Fujiwara","bg":"Фудживара","hu":"Fujiwara","el":"Φουτζιβάρα","da":"Fujiwara","lv":"Fujiwara","lt":"Fujiwara","pt":"Fujiwara","sk":"Fujiwara","sl":"Fujiwara","fi":"Fujiwara","hr":"Fujiwara","cs":"Fujiwara","sv":"Fujiwara","et":"Fujiwara","hi":"फुजिवारा","bn":"ফুজিওয়ারা","ar":"فوجيوارا","fa":"فوجی‌وارا","ur":"فوجیوارا","id":"Fujiwara","vi":"Fujiwara","th":"ฟูจิวาระ","ko":"후지와라","ja":"藤原","zh":"藤原","kk":"Фудзивара"},
  "hidesato": {"ru":"Хидэсато","uk":"Хідесато","en":"Hidesato","de":"Hidesato","es":"Hidesato","fr":"Hidesato","pl":"Hidesato","tr":"Hidesato","it":"Hidesato","ro":"Hidesato","bg":"Хидесато","hu":"Hidesato","el":"Χιντεσάτο","da":"Hidesato","lv":"Hidesato","lt":"Hidesato","pt":"Hidesato","sk":"Hidesato","sl":"Hidesato","fi":"Hidesato","hr":"Hidesato","cs":"Hidesato","sv":"Hidesato","et":"Hidesato","hi":"हिदेसातो","bn":"হিদেসাতো","ar":"هيديساتو","fa":"هیده‌ساتو","ur":"ہیدیساتو","id":"Hidesato","vi":"Hidesato","th":"ฮิเดซาโตะ","ko":"히데사토","ja":"秀郷","zh":"秀乡","kk":"Хидэсато"},
  "japan": {"ru":"Япония","uk":"Японія","en":"Japan","de":"Japan","es":"Japan","fr":"Japan","pl":"Japan","tr":"Japan","it":"Japan","ro":"Japan","bg":"Япония","hu":"Japan","el":"Ιαπωνία","da":"Japan","lv":"Japan","lt":"Japan","pt":"Japan","sk":"Japan","sl":"Japan","fi":"Japan","hr":"Japan","cs":"Japan","sv":"Japan","et":"Japan","hi":"जापान","bn":"জাপান","ar":"اليابان","fa":"ژاپن","ur":"جاپان","id":"Japan","vi":"Japan","th":"ญี่ปุ่น","ko":"일본","ja":"日本","zh":"日本","kk":"Жапония"},
  "koto": {"ru":"кото (инструмент)","uk":"кото (інструмент)","en":"Koto","de":"Koto","es":"Koto","fr":"Koto","pl":"Koto","tr":"Koto","it":"Koto","ro":"Koto","bg":"кото","hu":"Koto","el":"κότο","da":"Koto","lv":"Koto","lt":"Koto","pt":"Koto","sk":"Koto","sl":"Koto","fi":"Koto","hr":"Koto","cs":"Koto","sv":"Koto","et":"Koto","hi":"कोटो (वाद्य)","bn":"কোতো (যন্ত্র)","ar":"كوتو","fa":"کوتو","ur":"کوٹو","id":"Koto","vi":"Koto","th":"โคโตะ","ko":"고토 (악기)","ja":"箏（琴）","zh":"筝（日本古筝）","kk":"кото (аспап)"},
  "leo": {"ru":"Лео (имя)","uk":"Лео (ім'я)","en":"Leo","de":"Leo","es":"Leo","fr":"Leo","pl":"Leo","tr":"Leo","it":"Leo","ro":"Leo","bg":"Лео","hu":"Leo","el":"Λέο","da":"Leo","lv":"Leo","lt":"Leo","pt":"Leo","sk":"Leo","sl":"Leo","fi":"Leo","hr":"Leo","cs":"Leo","sv":"Leo","et":"Leo","hi":"लियो","bn":"লিও","ar":"ليو","fa":"لئو","ur":"لیو","id":"Leo","vi":"Leo","th":"ลีโอ","ko":"레오","ja":"レオ","zh":"利奥","kk":"Лео"},
  "lisbon": {"ru":"Лиссабон","uk":"Лісабон","en":"Lisbon","de":"Lisbon","es":"Lisbon","fr":"Lisbon","pl":"Lisbon","tr":"Lisbon","it":"Lisbon","ro":"Lisbon","bg":"Лисабон","hu":"Lisbon","el":"Λισαβόνα","da":"Lisbon","lv":"Lisbon","lt":"Lisbon","pt":"Lisbon","sk":"Lisbon","sl":"Lisbon","fi":"Lisbon","hr":"Lisbon","cs":"Lisbon","sv":"Lisbon","et":"Lisbon","hi":"लिस्बन","bn":"লিসবন","ar":"لشبونة","fa":"لیسبون","ur":"لزبن","id":"Lisbon","vi":"Lisbon","th":"ลิสบอน","ko":"리스본","ja":"リスボン","zh":"里斯本","kk":"Лиссабон"},
  "maya": {"ru":"Майя (имя)","uk":"Майя (ім'я)","en":"Maya","de":"Maya","es":"Maya","fr":"Maya","pl":"Maya","tr":"Maya","it":"Maya","ro":"Maya","bg":"Мая","hu":"Maya","el":"Μάγια","da":"Maya","lv":"Maya","lt":"Maya","pt":"Maya","sk":"Maya","sl":"Maya","fi":"Maya","hr":"Maya","cs":"Maya","sv":"Maya","et":"Maya","hi":"माया","bn":"মায়া","ar":"مايا","fa":"مایا","ur":"مایا","id":"Maya","vi":"Maya","th":"มายา","ko":"마야","ja":"マヤ","zh":"玛雅","kk":"Майя"},
  "mikami": {"ru":"Миками (гора)","uk":"Мікамі (гора)","en":"Mikami","de":"Mikami","es":"Mikami","fr":"Mikami","pl":"Mikami","tr":"Mikami","it":"Mikami","ro":"Mikami","bg":"Миками","hu":"Mikami","el":"Μικάμι","da":"Mikami","lv":"Mikami","lt":"Mikami","pt":"Mikami","sk":"Mikami","sl":"Mikami","fi":"Mikami","hr":"Mikami","cs":"Mikami","sv":"Mikami","et":"Mikami","hi":"मिका पर्वत","bn":"মিকামি","ar":"ميكامي","fa":"میکامی","ur":"میکامی","id":"Mikami","vi":"Mikami","th":"มิคามิ","ko":"미카미산","ja":"三上山","zh":"三上山","kk":"Миками"},
  "nina": {"ru":"Нина (имя)","uk":"Ніна (ім'я)","en":"Nina","de":"Nina","es":"Nina","fr":"Nina","pl":"Nina","tr":"Nina","it":"Nina","ro":"Nina","bg":"Нина","hu":"Nina","el":"Νίνα","da":"Nina","lv":"Nina","lt":"Nina","pt":"Nina","sk":"Nina","sl":"Nina","fi":"Nina","hr":"Nina","cs":"Nina","sv":"Nina","et":"Nina","hi":"नीना","bn":"নিনা","ar":"نينا","fa":"نینا","ur":"نینا","id":"Nina","vi":"Nina","th":"นีน่า","ko":"니나","ja":"ニーナ","zh":"尼娜","kk":"Нина"},
  "patel": {"ru":"Патель (фамилия)","uk":"Патель (прізвище)","en":"Patel","de":"Patel","es":"Patel","fr":"Patel","pl":"Patel","tr":"Patel","it":"Patel","ro":"Patel","bg":"Пател","hu":"Patel","el":"Πατέλ","da":"Patel","lv":"Patel","lt":"Patel","pt":"Patel","sk":"Patel","sl":"Patel","fi":"Patel","hr":"Patel","cs":"Patel","sv":"Patel","et":"Patel","hi":"पटेल","bn":"প্যাটেল","ar":"باتيل","fa":"پاتل","ur":"پٹیل","id":"Patel","vi":"Patel","th":"พาเทล","ko":"파텔","ja":"パテル","zh":"帕特尔","kk":"Патель"},
  "samisen": {"ru":"сямисэн (инструмент)","uk":"сямісен (інструмент)","en":"Samisen","de":"Samisen","es":"Samisen","fr":"Samisen","pl":"Samisen","tr":"Samisen","it":"Samisen","ro":"Samisen","bg":"сямисен","hu":"Samisen","el":"σαμισέν","da":"Samisen","lv":"Samisen","lt":"Samisen","pt":"Samisen","sk":"Samisen","sl":"Samisen","fi":"Samisen","hr":"Samisen","cs":"Samisen","sv":"Samisen","et":"Samisen","hi":"सामिसेन","bn":"সামিসেন","ar":"شاميسين","fa":"شامیسن","ur":"سامیسن","id":"Samisen","vi":"Samisen","th":"ซามิเซ็ง","ko":"샤미센","ja":"三味線","zh":"三味线","kk":"сямисэн"},
  "sara": {"ru":"Сара (имя)","uk":"Сара (ім'я)","en":"Sara","de":"Sara","es":"Sara","fr":"Sara","pl":"Sara","tr":"Sara","it":"Sara","ro":"Sara","bg":"Сара","hu":"Sara","el":"Σάρα","da":"Sara","lv":"Sara","lt":"Sara","pt":"Sara","sk":"Sara","sl":"Sara","fi":"Sara","hr":"Sara","cs":"Sara","sv":"Sara","et":"Sara","hi":"सारा","bn":"সারা","ar":"سارة","fa":"سارا","ur":"سارہ","id":"Sara","vi":"Sara","th":"ซาร่า","ko":"사라","ja":"サラ","zh":"萨拉","kk":"Сара"},
  "seta-no-karashi": {"ru":"мост Сэта","uk":"міст Сета","en":"Seta-no-Karashi","de":"Seta-no-Karashi","es":"Seta-no-Karashi","fr":"Seta-no-Karashi","pl":"Seta-no-Karashi","tr":"Seta-no-Karashi","it":"Seta-no-Karashi","ro":"Seta-no-Karashi","bg":"мост Сета","hu":"Seta-no-Karashi","el":"Γέφυρα Σέτα","da":"Seta-no-Karashi","lv":"Seta-no-Karashi","lt":"Seta-no-Karashi","pt":"Seta-no-Karashi","sk":"Seta-no-Karashi","sl":"Seta-no-Karashi","fi":"Seta-no-Karashi","hr":"Seta-no-Karashi","cs":"Seta-no-Karashi","sv":"Seta-no-Karashi","et":"Seta-no-Karashi","hi":"सेता पुल","bn":"সেতা সেতু","ar":"جسر سيتا","fa":"پل ستا","ur":"سیتا پل","id":"Seta-no-Karashi","vi":"Seta-no-Karashi","th":"สะพานเซตะ","ko":"세타의 다리","ja":"瀬田の唐橋","zh":"濑田唐桥","kk":"Сэта көпірі"},
  "tawara": {"ru":"Тавара","uk":"Тавара","en":"Tawara","de":"Tawara","es":"Tawara","fr":"Tawara","pl":"Tawara","tr":"Tawara","it":"Tawara","ro":"Tawara","bg":"Тавара","hu":"Tawara","el":"Ταβάρα","da":"Tawara","lv":"Tawara","lt":"Tawara","pt":"Tawara","sk":"Tawara","sl":"Tawara","fi":"Tawara","hr":"Tawara","cs":"Tawara","sv":"Tawara","et":"Tawara","hi":"तावारा","bn":"তাওয়ারা","ar":"تاوارا","fa":"تاوارا","ur":"تاوارا","id":"Tawara","vi":"Tawara","th":"ทาวาระ","ko":"타와라","ja":"俵","zh":"田原","kk":"Тавара"},
  "toda": {"ru":"Тода","uk":"Тода","en":"Toda","de":"Toda","es":"Toda","fr":"Toda","pl":"Toda","tr":"Toda","it":"Toda","ro":"Toda","bg":"Тода","hu":"Toda","el":"Τόντα","da":"Toda","lv":"Toda","lt":"Toda","pt":"Toda","sk":"Toda","sl":"Toda","fi":"Toda","hr":"Toda","cs":"Toda","sv":"Toda","et":"Toda","hi":"तोदा","bn":"তোদা","ar":"تودا","fa":"تودا","ur":"توڈا","id":"Toda","vi":"Toda","th":"โทดะ","ko":"토다","ja":"藤太","zh":"藤太","kk":"Тода"},
  "tom": {"ru":"Том (имя)","uk":"Том (ім'я)","en":"Tom","de":"Tom","es":"Tom","fr":"Tom","pl":"Tom","tr":"Tom","it":"Tom","ro":"Tom","bg":"Том","hu":"Tom","el":"Τομ","da":"Tom","lv":"Tom","lt":"Tom","pt":"Tom","sk":"Tom","sl":"Tom","fi":"Tom","hr":"Tom","cs":"Tom","sv":"Tom","et":"Tom","hi":"टॉम","bn":"টম","ar":"توم","fa":"تام","ur":"ٹام","id":"Tom","vi":"Tom","th":"ทอม","ko":"톰","ja":"トム","zh":"汤姆","kk":"Том"},
  "wi-fi": {"ru":"Wi-Fi (интернет)","uk":"Wi-Fi (інтернет)","en":"Wi-Fi","de":"Wi-Fi","es":"Wi-Fi","fr":"Wi-Fi","pl":"Wi-Fi","tr":"Wi-Fi","it":"Wi-Fi","ro":"Wi-Fi","bg":"Wi-Fi","hu":"Wi-Fi","el":"Wi-Fi","da":"Wi-Fi","lv":"Wi-Fi","lt":"Wi-Fi","pt":"Wi-Fi","sk":"Wi-Fi","sl":"Wi-Fi","fi":"Wi-Fi","hr":"Wi-Fi","cs":"Wi-Fi","sv":"Wi-Fi","et":"Wi-Fi","hi":"वाई-फ़ाई","bn":"ওয়াই-ফাই","ar":"واي فاي","fa":"وای‌فای","ur":"وائی فائی","id":"Wi-Fi","vi":"Wi-Fi","th":"ไวไฟ","ko":"와이파이","ja":"Wi-Fi","zh":"无线网络（Wi-Fi）","kk":"Wi-Fi"},
  "accompanied": {"en":"accompanied","ru":"в сопровождении, сопровождал","uk":"у супроводі, разом із","de":"begleitet","es":"acompañado","fr":"accompagné","pl":"w towarzystwie","it":"accompagnato","tr":"eşlik edilen","pt":"acompanhado","ro":"însoțit","bg":"придружен","cs":"doprovázený","sk":"sprevádzaný","hu":"kísért","el":"συνοδευόμενος","sl":"v spremstvu","et":"saadetud","lt":"lydimas","da":"ledsaget","fi":"saatettu","sv":"åtföljd","hr":"u pratnji","lv":"pavadīts","hi":"साथ में, साथ दिया","ar":"مصحوب","id":"ditemani","vi":"đi cùng, kèm theo","th":"พร้อมด้วย","ko":"동행한","ja":"付き添われた","bn":"সঙ্গী","fa":"همراهی شده","zh":"陪同，陪伴","ur":"ساتھ دیا","kk":"ілесіп жүрген"},
  "against": {"en":"against","ru":"против, к, об","uk":"проти, до, об","de":"gegen","es":"contra","fr":"contre","pl":"przeciwko","it":"contro","tr":"karşı","pt":"contra","ro":"împotriva","bg":"срещу","cs":"proti","sk":"proti","hu":"ellen","el":"εναντίον","sl":"proti","et":"vastu","lt":"prieš","da":"mod","fi":"vastaan","sv":"mot","hr":"protiv","lv":"pret","hi":"के खिलाफ","ar":"ضد","id":"melawan, terhadap","vi":"chống lại, tựa vào","th":"ต่อต้าน, พิง","ko":"~에 반대하여, 맞서","ja":"〜に対して、寄りかかって","bn":"বিরুদ্ধে","fa":"علیه, در برابر","zh":"反对，紧靠","ur":"کے خلاف","kk":"қарсы"},
  "aim": {"en":"aim, target","ru":"цель, целиться","uk":"ціль, цілитися","de":"zielen, Ziel","es":"apuntar, objetivo","fr":"viser, objectif","pl":"cel, celować","it":"mirare, obiettivo","tr":"hedef, nişan almak","pt":"mirar, objetivo","ro":"țintă, a ținti","bg":"цел, целя се","cs":"cíl, mířit","sk":"cieľ, mieriť","hu":"cél, céloz","el":"στόχος, στοχεύω","sl":"cilj, meriti","et":"siht, sihtima","lt":"tikslas, taikytis","da":"sigte, mål","fi":"tähdätä, tavoite","sv":"sikta, mål","hr":"cilj, ciljati","lv":"mērķis, mērķēt","hi":"निशाना साधना, उद्देश्य","ar":"هدف, صوب","id":"membidik, tujuan","vi":"nhắm vào, mục tiêu","th":"เล็ง, เป้าหมาย","ko":"겨냥하다, 목표","ja":"狙う、目的","bn":"লক্ষ্য, নিশানা করা","fa":"هدف, نشانه گرفتن","zh":"瞄准，目标","ur":"نشانہ باندھنا، مقصد","kk":"нысана, көздеу"},
  "bid": {"en":"commanded, ordered","ru":"велел, приказал","uk":"наказав, звелів","de":"gebot, befahl","es":"ordenó, mandó","fr":"ordonna, pria","pl":"rozkazał","it":"ordinò, invitò","tr":"emretti, buyurdu","pt":"ordenou, mandou","ro":"a poruncit","bg":"заповяда","cs":"přikázal","sk":"prikázal","hu":"parancsolt","el":"διέταξε","sl":"ukazal","et":"käskis","lt":"liepė","da":"bød, befalede","fi":"käski","sv":"bjöd, befallde","hr":"naredio je","lv":"pavēlēja","hi":"आज्ञा दी","ar":"أمر","id":"memerintahkan","vi":"ra lệnh","th":"สั่ง","ko":"명령했다","ja":"命じた","bn":"আদেশ দিল","fa":"دستور داد","zh":"命令，吩咐","ur":"حکم دیا","kk":"бұйырды"},
  "bounds": {"en":"bounds, limits","ru":"границы, пределы","uk":"межі, кордони","de":"Grenzen, Schranken","es":"límites","fr":"limites","pl":"granice","it":"limiti","tr":"sınırlar","pt":"limites","ro":"limite, hotare","bg":"граници","cs":"hranice, meze","sk":"hranice, medze","hu":"határok","el":"όρια","sl":"meje","et":"piirid","lt":"ribos","da":"grænser","fi":"rajat","sv":"gränser","hr":"granice","lv":"robežas","hi":"सीमाएं","ar":"حدود","id":"batasan","vi":"ranh giới, giới hạn","th":"ขอบเขต","ko":"한계, 범위","ja":"限界、範囲","bn":"সীমানা","fa":"حدود, مرزها","zh":"限度，界限","ur":"حدود","kk":"шекаралар, шектер"},
  "brightly": {"en":"brightly","ru":"ярко, светло","uk":"яскравo, світло","de":"hell, strahlend","es":"brillantemente","fr":"brillamment","pl":"jasno, jaskrawo","it":"brillantemente","tr":"parlak bir şekilde","pt":"brilhantemente","ro":"strălucitor","bg":"ярко","cs":"jasně, zářivě","sk":"jasne, žiarivo","hu":"fényesen","el":"λαμπερά","sl":"svetlo, jasno","et":"eredalt","lt":"ryškiai","da":"klart, lysende","fi":"kirkkaasti","sv":"ljust, strålande","hr":"sjajno, jarko","lv":"spoži","hi":"चमकते हुए","ar":"بسطوع","id":"dengan terang","vi":"rực rỡ, sáng sủa","th":"อย่างสดใส","ko":"밝게","ja":"明るく","bn":"উজ্জ্বলভাবে","fa":"به روشنی, درخشان","zh":"明亮地","ur":"چمک کے ساتھ","kk":"жарқырап"},
  "caught": {"en":"caught","ru":"поймал, пойманный","uk":"спіймав, зловив","de":"fing, erwischt","es":"atrapó","fr":"attrapé","pl":"złapał","it":"ha catturato","tr":"yakaladı","pt":"apanhou, capturou","ro":"a prins","bg":"хвана","cs":"chytil","sk":"chytil","hu":"elkapott","el":"έπιασε","sl":"ujel","et":"püütud","lt":"pagavo","da":"fangede","fi":"sai kiinni","sv":"fångade","hr":"uhvatio","lv":"noķēra","hi":"पकड़ लिया","ar":"أمسك","id":"menangkap","vi":"đã bắt","th":"จับได้","ko":"잡았다","ja":"捕まえた","bn":"ধরেছিল","fa":"گرفت","zh":"抓住，捕获","ur":"پکڑا","kk":"ұстап алды"},
  "ceremoniously": {"en":"ceremoniously","ru":"церемонно, торжественно","uk":"церемонно, урочисто","de":"feierlich, zeremoniell","es":"ceremoniosamente","fr":"cérémonieusement","pl":"uroczyście","it":"cerimoniosamente","tr":"törensel olarak","pt":"cerimoniosamente","ro":"ceremonios","bg":"церемониално","cs":"slavnostně, obřadně","sk":"slávnostne","hu":"ünnepélyesen","el":"τελετουργικά","sl":"slovesno","et":"pidulikult","lt":"iškilmingai","da":"højtideligt","fi":"juhlallisesti","sv":"högtidligt","hr":"svečano","lv":"svinīgi","hi":"समारोहपूर्वक","ar":"بمراسيم, بوقار","id":"dengan khidmat","vi":"trang trọng","th":"อย่างเป็นทางการ","ko":"정중하게, 의식에 맞춰","ja":"礼儀正しく","bn":"আনুষ্ঠানিকভাবে","fa":"با تشریفات","zh":"隆重地，客套地","ur":"باقاعدہ طریقے سے","kk":"салтанатты түрде"},
  "certain": {"en":"certain, specific","ru":"определенный, некоторый","uk":"певний, деякий","de":"bestimmt, gewiss","es":"cierto, seguro","fr":"certain","pl":"pewien, określony","it":"certo, determinato","tr":"belirli, kesin","pt":"certo, determinado","ro":"anumit, sigur","bg":"определен","cs":"určitý, jistý","sk":"určitý, istý","hu":"bizonyos","el":"συγκεκριμένος, βέβαιος","sl":"določen","et":"teatud, kindel","lt":"tam tikras","da":"vis, bestemt","fi":"tietty","sv":"viss, bestämd","hr":"određen, siguran","lv":"noteikts","hi":"निश्चित, कुछ","ar":"محدد, معين","id":"tertentu","vi":"nhất định, chắc chắn","th":"แน่นอน, บาง","ko":"어떤, 특정한","ja":"ある、特定の","bn":"নির্দিষ্ট","fa":"مشخص, معین","zh":"某种，确定的","ur":"خاص، معین","kk":"белгілі бір"},
  "check-out": {"en":"check-out","ru":"выезд (из отеля), расчет","uk":"виїзд (з готелю), розрахунок","de":"Abreise, Check-out","es":"salida, check-out","fr":"départ, check-out","pl":"wymeldowanie","it":"partenza, check-out","tr":"çıkış, check-out","pt":"saída, check-out","ro":"plecare, check-out","bg":"напускане на хотел","cs":"odhlášení z hotelu","sk":"odhlásenie","hu":"kijelentkezés","el":"αναχώρηση από ξενοδοχείο","sl":"odjava iz hotela","et":"hotellist väljaregistreerimine","lt":"išsiregistravimas","da":"udtjekning","fi":"uloskirjautuminen","sv":"utcheckning","hr":"odjava iz hotela","lv":"izrakstīšanās","hi":"होटल से रवानगी","ar":"تسجيل المغادرة","id":"proses keluar hotel","vi":"trả phòng","th":"เช็คเอาท์","ko":"체크아웃, 퇴실","ja":"チェックアウト","bn":"হোটেল ত্যাগ","fa":"تصفیه حساب و خروج","zh":"结账退房","ur":"ہوٹل سے روانگی","kk":"қонақүйден шығу"},
  "creep": {"en":"creep, crawl","ru":"ползти, мурашки","uk":"повзти, мурашки","de":"kriechen, schleichen","es":"arrastrarse","fr":"ramper","pl":"czołgać się","it":"strisciare","tr":"sürünmek","pt":"arrastar-se","ro":"a se târî","bg":"пълзя","cs":"plížit se, lézt","sk":"plaziť sa","hu":"kúszik, mászik","el":"έρπω","sl":"plaziti se","et":"roomama","lt":"šliaužti","da":"krybe","fi":"ryömiä","sv":"krypa","hr":"puzati","lv":"rāpot","hi":"रेंगना","ar":"زحف","id":"merayap","vi":"bò, rón rén","th":"คลาน","ko":"기어가다, 소름 끼치다","ja":"這う、ぞっとする","bn":"হামাগুড়ি দেওয়া","fa":"خزیدن","zh":"爬行，毛骨悚然","ur":"رینگنا","kk":"өрмелеу, жорғалау"},
  "dauntlessly": {"en":"dauntlessly","ru":"бесстрашно, неустрашимо","uk":"безстрашно, неустрашимо","de":"furchtlos","es":"intrépidamente","fr":"intrépidement","pl":"nieustraszenie","it":"intrepidamente","tr":"korkusuzca","pt":"intrépida e bravamente","ro":"neînfricat","bg":"безстрашно","cs":"neohroženě","sk":"neohrozene","hu":"rettenthetetlenül","el":"ατρόμητα","sl":"neustrašno","et":"kartmatult","lt":"be baimės","da":"frygtløst","fi":"pelottomasti","sv":"oförskräckt","hr":"neustrašivo","lv":"bezbailīgi","hi":"निडर होकर","ar":"بجسارة, بلا خوف","id":"dengan gagah berani","vi":"can đảm, bất khuất","th":"อย่างไม่เกรงกลัว","ko":"용감하게, 굽히지 않고","ja":"恐れずに、勇敢に","bn":"নির্ভয়ে","fa":"بی‌باکانه","zh":"勇敢地，大无畏地","ur":"بے خوفی سے","kk":"қорықпай, ержүректікпен"},
  "deliciously": {"en":"deliciously","ru":"восхитительно, очень вкусно","uk":"чудово, дуже смачно","de":"köstlich","es":"deliciosamente","fr":"délicieusement","pl":"pysznie, wyśmienicie","it":"deliziosamente","tr":"lezzetli bir şekilde","pt":"deliciosamente","ro":"delicios","bg":"вкусно","cs":"lahodně","sk":"lahodne","hu":"ízletesen","el":"νόστιμα","sl":"okusno","et":"maitsvalt","lt":"skaniai","da":"lækkert","fi":"herkullisesti","sv":"läckert","hr":"ukusno","lv":"gardi","hi":"स्वादिष्ट रूप से","ar":"بلذة، بشكل لذيذ","id":"dengan lezat","vi":"thơm ngon","th":"อย่างเอร็ดอร่อย","ko":"맛있게","ja":"とても美味しく","bn":"সুস্বাদুভাবে","fa":"به طرز لذیذی","zh":"美味地","ur":"مزیدار انداز میں","kk":"өте дәмді"},
  "everything": {"en":"everything","ru":"всё, все","uk":"все","de":"alles","es":"todo","fr":"tout","pl":"wszystko","it":"tutto","tr":"her şey","pt":"tudo","ro":"totul, tot","bg":"всичко","cs":"všechno, vše","sk":"všetko","hu":"minden","el":"όλα","sl":"vse","et":"kõik","lt":"viskas","da":"alt","fi":"kaikki","sv":"allt","hr":"sve","lv":"viss","hi":"सब कुछ","ar":"كل شيء","id":"semuanya","vi":"mọi thứ","th":"ทุกอย่าง","ko":"모든 것","ja":"すべて","bn":"সবকিছু","fa":"همه چیز","zh":"一切，每件事","ur":"سب کچھ","kk":"бәрі, барлығы"},
  "eat": {"en":"eat","ru":"есть, кушать","uk":"їсти, куштувати","de":"essen","es":"comer","fr":"manger","pl":"jeść","it":"mangiare","tr":"yemek yemek","pt":"comer","ro":"a mânca","bg":"ям","cs":"jíst","sk":"jesť","hu":"enni","el":"τρώω","sl":"jesti","et":"sööma","lt":"valgyti","da":"spise","fi":"syödä","sv":"äta","hr":"jesti","lv":"ēst","hi":"खाना","ar":"أكل","id":"makan","vi":"ăn","th":"กิน, ทาน","ko":"먹다","ja":"食べる","bn":"খাওয়া","fa":"خوردن","zh":"吃","ur":"کھانا","kk":"жеу"},
  "explain": {"en":"explain","ru":"объяснять","uk":"пояснювати","de":"erklären","es":"explicar","fr":"expliquer","pl":"wyjaśniać","it":"spiegare","tr":"açıklamak","pt":"explicar","ro":"a explica","bg":"обяснявам","cs":"vysvětlit","sk":"vysvetliť","hu":"elmagyaráz","el":"εξηγώ","sl":"razložiti","et":"selgitama","lt":"paaiškinti","da":"forklare","fi":"selittää","sv":"förklara","hr":"objasniti","lv":"paskaidrot","hi":"समझाना","ar":"شرح","id":"menjelaskan","vi":"giải thích","th":"อธิบาย","ko":"설명하다","ja":"説明する","bn":"ব্যাখ্যা করা","fa":"توضیح دادن","zh":"解释，说明","ur":"وضاحت کرنا","kk":"түсіндіру"},
  "forward": {"en":"forward, ahead","ru":"вперёд","uk":"вперед","de":"vorwärts","es":"adelante","fr":"en avant","pl":"naprzód","it":"avanti","tr":"ileri","pt":"para a frente","ro":"înainte","bg":"напред","cs":"vpřed","sk":"vpred","hu":"előre","el":"εμπρός","sl":"naprej","et":"edasi","lt":"pirmyn","da":"fremad","fi":"eteenpäin","sv":"framåt","hr":"naprijed","lv":"uz priekšu","hi":"आगे की ओर","ar":"إلى الأمام","id":"ke depan","vi":"về phía trước","th":"ไปข้างหน้า","ko":"앞으로","ja":"前へ","bn":"সামনে","fa":"به جلو","zh":"向前","ur":"آگے","kk":"алға"},
  "grand-children": {"en":"grandchildren","ru":"внуки","uk":"онуки","de":"Enkelkinder","es":"nietos","fr":"petits-enfants","pl":"wnuki","it":"nipoti","tr":"torunlar","pt":"netos","ro":"nepoți","bg":"внуци","cs":"vnoučata","sk":"vnúčatá","hu":"unokák","el":"εγγόνια","sl":"vnuki","et":"lapselapsed","lt":"anūkai","da":"børnebørn","fi":"lastenlapset","sv":"barnbarn","hr":"unuci","lv":"mazbērni","hi":"पोते-पोतियाँ","ar":"أحفاد","id":"cucu-cucu","vi":"các cháu","th":"หลานๆ","ko":"손주들","ja":"孫たち","bn":"নাতি-নাতনি","fa":"نوه‌ها","zh":"孙子孙女","ur":"پوتے پوتیاں","kk":"немерелер"},
  "harmlessly": {"en":"harmlessly","ru":"безвредно, безобидно","uk":"нешкідливо, безпечно","de":"harmlos","es":"inofensivamente","fr":"inoffensivement","pl":"nieszkodliwie","it":"innocuamente","tr":"zararsızca","pt":"inofensivamente","ro":"inofensiv","bg":"безвредно","cs":"neškodně","sk":"neškodne","hu":"ártalmatlanul","el":"αβλαβώς","sl":"nenevarno","et":"kahjutult","lt":"nekenksmingai","da":"harmløst","fi":"harmittomasti","sv":"harmlöst","hr":"bezopasno","lv":"nekaitīgi","hi":"हानिरहित तरीके से","ar":"بشكل غير ضار","id":"tanpa membahayakan","vi":"vô hại","th":"อย่างไม่เป็นอันตราย","ko":"해를 끼치지 않고","ja":"害を与えずに","bn":"ক্ষতি না করে","fa":"بی‌ضرر","zh":"无害地","ur":"بے ضرر انداز میں","kk":"зиянсыз"},
  "henceforth": {"en":"henceforth","ru":"впредь, с этого времени","uk":"відтепер, надалі","de":"fortan, von nun an","es":"de ahora en adelante","fr":"dorénavant","pl":"odtąd","it":"d'ora in poi","tr":"bundan böyle","pt":"de agora em diante","ro":"de acum înainte","bg":"отсега нататък","cs":"napříště, od nynějška","sk":"odteraz","hu":"ezentúl","el":"στο εξής","sl":"odslej","et":"edaspidi","lt":"nuo šiol","da":"fremover","fi":"tästedes","sv":"hädanefter","hr":"ubuduće","lv":"turpmāk","hi":"अब से, भविष्य में","ar":"من الآن فصاعدا","id":"mulai sekarang","vi":"kể từ nay","th":"นับแต่นี้เป็นต้นไป","ko":"이제부터는","ja":"これ以降","bn":"এখন থেকে","fa":"از این پس","zh":"从此以后","ur":"اب سے آگے","kk":"бұдан былай"},
  "hung": {"en":"hung, was hanging","ru":"висел, повесил","uk":"висів, повісив","de":"hing, hing auf","es":"colgó, colgaba","fr":"pendait, accroché","pl":"wisiał","it":"pendeva, ha appeso","tr":"asıldı, astı","pt":"pendurou, estava pendurado","ro":"atârna, a agățat","bg":"висеше","cs":"visel, pověsil","sk":"visel, zavesil","hu":"lógott, akasztott","el":"κρεμόταν","sl":"visel","et":"rippus","lt":"kabojo","da":"hang","fi":"riippui","sv":"hängde","hr":"visio je","lv":"karājās","hi":"लटका हुआ था","ar":"علق, تدلى","id":"tergantung, menggantung","vi":"treo, lơ lửng","th":"แขวนอยู่","ko":"걸려 있었다","ja":"ぶら下がっていた","bn":"ঝুলে ছিল","fa":"آویزان بود","zh":"悬挂，垂挂","ur":"لٹکا ہوا تھا","kk":"ілулі тұрды"},
  "man": {"en":"man, human","ru":"человек, мужчина","uk":"чоловік, людина","de":"Mann, Mensch","es":"hombre","fr":"homme","pl":"mężczyzna, człowiek","it":"uomo","tr":"adam, insan","pt":"homem","ro":"bărbat, om","bg":"мъж, човек","cs":"muž, člověk","sk":"muž, človek","hu":"férfi, ember","el":"άνδρας, άνθρωπος","sl":"moški, človek","et":"mees, inimene","lt":"vyras, žmogus","da":"mand","fi":"mies","sv":"man","hr":"čovjek, muškarac","lv":"vīrietis, cilvēks","hi":"आदमी, पुरुष","ar":"رجل, إنسان","id":"pria, orang","vi":"người đàn ông","th":"ผู้ชาย","ko":"남자, 사람","ja":"男、人間","bn":"মানুষ, পুরুষ","fa":"مرد, انسان","zh":"男人，人","ur":"آدمی، مرد","kk":"ер адам, кісі"},
  "oh": {"en":"oh!","ru":"о!, ой!","uk":"о!, ой!","de":"oh!, ach!","es":"¡oh!","fr":"oh !","pl":"o!, ach!","it":"oh!","tr":"ah!, ey!","pt":"ó!, oh!","ro":"o!, vai!","bg":"о!, ох!","cs":"ó!, ach!","sk":"ó!, ach!","hu":"ó!, jaj!","el":"ω!","sl":"o!, ah!","et":"oo!, oh!","lt":"o!, oi!","da":"åh!, oh!","fi":"voi!, oi!","sv":"åh!, o!","hr":"o!, oh!","lv":"ak!, ak vai!","hi":"ओह!","ar":"آه!، أوه!","id":"oh!","vi":"ôi!","th":"โอ้!","ko":"오!, 아!","ja":"ああ！、おお！","bn":"ওহ!","fa":"اوه!","zh":"哦！，哎呀！","ur":"اوہ!","kk":"о!, ой!"},
  "practise": {"en":"practise","ru":"практиковать, упражняться","uk":"практикувати, вправлятися","de":"üben, praktizieren","es":"practicar","fr":"pratiquer, s’entraîner","pl":"ćwiczyć, praktykować","it":"esercitarsi, praticare","tr":"pratik yapmak","pt":"praticar, exercitar","ro":"a practica","bg":"практикувам","cs":"procvičovat","sk":"precvičovať","hu":"gyakorol","el":"εξασκούμαι","sl":"vaditi","et":"harjutama","lt":"praktikuotis","da":"øve","fi":"harjoitella","sv":"öva","hr":"vježbati","lv":"trenēties","hi":"अभ्यास करना","ar":"ممارسة","id":"berlatih","vi":"luyện tập","th":"ฝึกฝน","ko":"연습하다","ja":"練習する","bn":"অনুশীলন করা","fa":"تمرین کردن","zh":"练习，实习","ur":"مشق کرنا","kk":"жаттығу, тәжірибе жасау"},
  "promised": {"en":"promised","ru":"обещал, обещанный","uk":"обіцяв, обіцяний","de":"versprach","es":"prometió","fr":"promis","pl":"obiecał","it":"ha promesso","tr":"söz verdi","pt":"prometeu","ro":"a promis","bg":"обеща","cs":"slíbil","sk":"sľúbil","hu":"megígérte","el":"υποσχέθηκε","sl":"obljubil","et":"lubas","lt":"pažadėjo","da":"lovede","fi":"lupasi","sv":"lovade","hr":"obećao je","lv":"apsolīja","hi":"वादा किया","ar":"وعد","id":"berjanji","vi":"đã hứa","th":"สัญญาแล้ว","ko":"약속했다","ja":"約束した","bn":"প্রতিশ্রুতি দিয়েছিল","fa":"قول داد","zh":"答应，承诺","ur":"وعدہ کیا","kk":"уәде берді"},
  "rainy": {"en":"rainy","ru":"дождливый","uk":"дощовий","de":"regnerisch","es":"lluvioso","fr":"pluvieux","pl":"deszczowy","it":"piovoso","tr":"yağmurlu","pt":"chuvoso","ro":"ploios","bg":"дъждовен","cs":"deštivý","sk":"daždivý","hu":"esős","el":"βροχερός","sl":"deževen","et":"vihmane","lt":"lietingas","da":"regnfuld","fi":"sateinen","sv":"regnig","hr":"kišovit","lv":"lietains","hi":"बरसाती","ar":"ماطر","id":"berhujan","vi":"có mưa","th":"ฝนตก","ko":"비 내리는","ja":"雨の降る","bn":"বৃষ্টিবহুল","fa":"بارانی","zh":"下雨的，多雨的","ur":"بارانی","kk":"жаңбырлы"},
  "red-carp": {"en":"red carp","ru":"красный карп","uk":"червоний короп","de":"roter Karpfen","es":"carpa roja","fr":"carpe rouge","pl":"czerwony karp","it":"carpa rossa","tr":"kırmızı sazan","pt":"carpa vermelha","ro":"crap roșu","bg":"червен шаран","cs":"červený kapr","sk":"červený kapor","hu":"vörös ponty","el":"κόκκινος κυπρίνος","sl":"rdeči krap","et":"punane karpkala","lt":"raudonasis karpis","da":"rød karpe","fi":"punainen karppi","sv":"röd karp","hr":"crveni šaran","lv":"sarkana karpa","hi":"लाल कार्प मछली","ar":"سمك الشبوط الأحمر","id":"ikan mas merah","vi":"cá chép đỏ","th":"ปลาคาร์พสีแดง","ko":"붉은 잉어","ja":"赤鯉（あかごい）","bn":"লাল কার্প মাছ","fa":"ماهی کپور قرمز","zh":"红鲤鱼","ur":"سرخ کارپ مچھلی","kk":"қызыл тұқы балық"},
  "restarting": {"en":"restarting","ru":"перезапуск, перезагрузка","uk":"перезапуск, перезавантаження","de":"Neustart","es":"reiniciando","fr":"redémarrage","pl":"ponowne uruchamianie","it":"riavvio","tr":"yeniden başlatılıyor","pt":"reiniciando","ro":"repornire","bg":"рестартиране","cs":"restartování","sk":"reštartovanie","hu":"újraindítás","el":"επανεκκίνηση","sl":"ponovni zagon","et":"taaskäivitamine","lt":"paleidimas iš naujo","da":"genstart","fi":"uudelleenkäynnistys","sv":"omstart","hr":"ponovno pokretanje","lv":"pārstartēšana","hi":"पुनरारंभ करना","ar":"إعادة التشغيل","id":"memulai ulang","vi":"khởi động lại","th":"กำลังรีสตาร์ท","ko":"다시 시작하는 중","ja":"再起動中","bn":"পুনরায় চালু হচ্ছে","fa":"راه‌اندازی مجدد","zh":"正在重新启动","ur":"دوبارہ شروع ہو رہا ہے","kk":"қайта қосу"},
  "salt-water": {"en":"salt water","ru":"соленая вода, морская вода","uk":"солона вода, морська вода","de":"Salzwasser","es":"agua salada","fr":"eau salée","pl":"słona woda","it":"acqua salata","tr":"tuzlu su","pt":"água salgada","ro":"apă sărată","bg":"солена вода","cs":"slaná voda","sk":"slaná voda","hu":"sós víz","el":"αλμυρό νερό","sl":"slana voda","et":"soolane vesi","lt":"sūrus vanduo","da":"saltvand","fi":"suolavesi","sv":"saltvatten","hr":"slana voda","lv":"sālsūdens","hi":"खारा पानी","ar":"ماء مالح","id":"air asin","vi":"nước mặn","th":"น้ำเค็ม","ko":"소금물, 바닷물","ja":"塩水、海水","bn":"লবণাক্ত জল","fa":"آب شور","zh":"盐水，海水","ur":"نمکین پانی","kk":"тұзды су"},
  "sea-green": {"en":"sea-green","ru":"цвета морской волны","uk":"кольору морської хвилі","de":"meergrün","es":"verde mar","fr":"vert d’eau","pl":"morski zielony","it":"verde acqua","tr":"deniz yeşili","pt":"verde-mar","ro":"verde marin","bg":"морско зелено","cs":"mořsky zelený","sk":"morsky zelený","hu":"tengerzöld","el":"θαλασσοπράσινο","sl":"morsko zelena","et":"mereroheline","lt":"jūros žalumo","da":"havgrøn","fi":"merenvihreä","sv":"havsgrön","hr":"morskozeleno","lv":"jūras zaļš","hi":"समुद्री हरा","ar":"أخضر بحري","id":"hijau laut","vi":"xanh nước biển","th":"สีเขียวอมฟ้า","ko":"바다빛 청록색","ja":"青緑色、海緑色","bn":"সমুদ্র-সবুজ","fa":"سبز دریایی","zh":"海绿色","ur":"سمندری سبز","kk":"теңіз жасыл түсті"},
  "serpent-dragon": {"en":"serpent-dragon","ru":"змей-дракон","uk":"змій-дракон","de":"Schlangendrache","es":"serpiente-dragón","fr":"serpent-dragon","pl":"wąż-smok","it":"serpente-drago","tr":"yılan-ejderha","pt":"serpente-dragão","ro":"șarpe-dragon","bg":"змей-дракон","cs":"hadí drak","sk":"hadí drak","hu":"kígyósárkány","el":"δράκος-φίδι","sl":"kačji zmaj","et":"madu-draakon","lt":"gyvatė-drakonas","da":"slangedrage","fi":"käärmelohikäärme","sv":"ormdrake","hr":"zmijoliki zmaj","lv":"čūska-pūķis","hi":"सांप-अजगर ड्रैगन","ar":"التنين الثعباني","id":"naga ular","vi":"rắn rồng","th":"มังกรคล้ายงู","ko":"뱀 형상의 용","ja":"大蛇の竜","bn":"সাপ-ড্রাগন","fa":"اژدهای مارگونه","zh":"蛇形恶龙","ur":"سانپ نما اژدہا","kk":"жылан тәрізді айдаһар"},
  "strange-looking": {"en":"strange-looking","ru":"странный на вид","uk":"дивний на вигляд","de":"seltsam aussehend","es":"de aspecto extraño","fr":"à l’aspect étrange","pl":"dziwnie wyglądający","it":"dall’aspetto strano","tr":"garip görünümlü","pt":"de aparência estranha","ro":"cu aspect ciudat","bg":"странно изглеждащ","cs":"zvláštně vypadající","sk":"podivne vyzerajúci","hu":"különös kinézetű","el":"παράξενος στην όψη","sl":"nenavadnega videza","et":"kummalise välimusega","lt":"keistos išvaizdos","da":"mærkeligt udseende","fi":"oudonnäköinen","sv":"märkligt utseende","hr":"čudnog izgleda","lv":"savāda izskata","hi":"अजीब दिखने वाला","ar":"غريب المظهر","id":"tampak aneh","vi":"trông kỳ lạ","th":"ดูแปลกตา","ko":"기이하게 생긴","ja":"奇妙な姿の","bn":"অদ্ভুত দেখতে","fa":"عجیب الخلقه","zh":"样貌奇特的","ur":"عجیب و غریب شکل والا","kk":"түрі оғаш"},
  "theatre": {"en":"theatre","ru":"театр","uk":"театр","de":"Theater","es":"teatro","fr":"théâtre","pl":"teatr","it":"teatro","tr":"tiyatro","pt":"teatro","ro":"teatru","bg":"театър","cs":"divadlo","sk":"divadlo","hu":"színház","el":"θέατρο","sl":"gledališče","et":"teater","lt":"teatras","da":"teater","fi":"teatteri","sv":"teater","hr":"kazalište","lv":"teātris","hi":"नाट्यशाला","ar":"مسرح","id":"teater","vi":"nhà hát","th":"โรงละคร","ko":"극장","ja":"劇場","bn":"থিয়েটার","fa":"تئاتر","zh":"剧院","ur":"تھیٹر","kk":"театр"},
  "throw": {"en":"throw","ru":"бросать, кидать","uk":"кидати, жбурляти","de":"werfen","es":"lanzar, tirar","fr":"lancer, jeter","pl":"rzucać","it":"lanciare","tr":"fırlatmak, atmak","pt":"jogar, lançar","ro":"a arunca","bg":"хвърлям","cs":"házet","sk":"hádzať","hu":"dobni","el":"ρίχνω","sl":"vreči, metati","et":"viskama","lt":"mesti","da":"kaste","fi":"heittää","sv":"kasta","hr":"baciti","lv":"mest","hi":"फेंकना","ar":"رمي","id":"melempar","vi":"ném","th":"ขว้าง, โยน","ko":"던지다","ja":"投げる","bn":"নিক্ষেপ করা","fa":"پرتاب کردن","zh":"投掷，扔","ur":"پھینکنا","kk":"лақтыру"},
  "twenty-five": {"en":"twenty-five","ru":"двадцать пять","uk":"двадцять п’ять","de":"fünfundzwanzig","es":"veinticinco","fr":"vingt-cinq","pl":"dwadzieścia pięć","it":"venticinque","tr":"yirmi beş","pt":"vinte e cinco","ro":"douăzeci și cinci","bg":"двадесет и пет","cs":"dvacet pět","sk":"dvadsaťpäť","hu":"huszonöt","el":"είκοσι πέντε","sl":"petindvajset","et":"kakskümmend viis","lt":"dvidešimt penki","da":"femogtyve","fi":"kaksikymmentäviisi","sv":"tjugofem","hr":"dvadeset i pet","lv":"divdesmit pieci","hi":"पच्चीस","ar":"خمسة وعشرون","id":"dua puluh lima","vi":"hai mươi lăm","th":"ยี่สิบห้า","ko":"스물다섯","ja":"二十五","bn":"পঁচিশ","fa":"بیست و پنج","zh":"二十五","ur":"پچیس","kk":"жиырма бес"},
  "unsure": {"en":"unsure, uncertain","ru":"неуверенный","uk":"невпевнений","de":"unsicher","es":"inseguro","fr":"incertain","pl":"niepewny","it":"insicuro, incerto","tr":"emin olmayan","pt":"inseguro","ro":"nesigur","bg":"несигурен","cs":"nejistý","sk":"neistý","hu":"bizonytalan","el":"αβέβαιος","sl":"negotov","et":"ebakindel","lt":"neužtikrintas","da":"usikker","fi":"epävarma","sv":"osäker","hr":"nesiguran","lv":"nedrošs","hi":"अनिश्चित","ar":"غير متأكد","id":"tidak yakin","vi":"không chắc chắn","th":"ไม่แน่ใจ","ko":"확신하지 못하는","ja":"不確かな","bn":"অনিশ্চিত","fa":"نامطمئن","zh":"不确定的","ur":"غیر یقینی","kk":"сенімсіз"},
  "worries": {"en":"worries","ru":"тревоги, волнения","uk":"хвилювання, тривоги","de":"Sorgen","es":"preocupaciones","fr":"inquiétudes","pl":"zmartwienia","it":"preoccupazioni","tr":"endişeler","pt":"preocupações","ro":"griji","bg":"притеснения","cs":"obavy, starosti","sk":"obavy","hu":"aggodalmak","el":"ανησυχίες","sl":"skrbi","et":"mured","lt":"rūpesčiai","da":"bekymringer","fi":"huolet","sv":"bekymmer","hr":"brige","lv":"rūpes","hi":"चिंताएं","ar":"مخاوف, قلق","id":"kekhawatiran","vi":"lo lắng","th":"ความกังวล","ko":"걱정거리들","ja":"心配事","bn":"উদ্বেগ","fa":"نگرانی‌ها","zh":"担忧，烦恼","ur":"فکریں","kk":"алаңдаушылықтар"},
  "worry": {"en":"worry","ru":"беспокоиться, волноваться","uk":"хвилюватися, непокоїтися","de":"sich sorgen","es":"preocuparse","fr":"s’inquiéter","pl":"martwić się","it":"preoccuparsi","tr":"endişelenmek","pt":"preocupar-se","ro":"a se îngrijora","bg":"безпокоя се","cs":"obávat se","sk":"obávať sa","hu":"aggódni","el":"ανησυχώ","sl":"skrbeti","et":"muretsema","lt":"jaudintis","da":"bekymre sig","fi":"huolehtia","sv":"oroa sig","hr":"brinuti se","lv":"uztraukties","hi":"चिंता करना","ar":"يقلق","id":"khawatir","vi":"lo lắng","th":"กังวล","ko":"걱정하다","ja":"心配する","bn":"চিন্তা করা","fa":"نگران بودن","zh":"担心，发愁","ur":"فکر کرنا","kk":"алаңдау"},
  "aprons": {"ru":"фартуки, передники","uk":"фартухи, фартушки","en":"aprons","de":"Schürzen","es":"delantales","fr":"tabliers","pl":"fartuchy","tr":"önlükler","it":"grembiuli","ro":"șorțuri","bg":"престилки","hu":"kötények","el":"ποδιές","da":"forklæder","lv":"priekšauti","lt":"prijuostės","pt":"aventais","sk":"zástery","sl":"predpasniki","fi":"esiliinat","hr":"pregače","cs":"zástěry","sv":"förkläden","et":"põlled","hi":"एप्रन","bn":"অ্যাপ্রন","ar":"مآزر","fa":"پیش‌بندها","ur":"ایپرن","id":"celemek","vi":"tạp dề","th":"ผ้ากันเปื้อน","ko":"앞치마","ja":"エプロン","zh":"围裙","kk":"алжапқыштар"},
  "beneath": {"ru":"под, ниже","uk":"під, нижче","en":"beneath, under","de":"unter, unterhalb","es":"debajo de","fr":"sous, au-dessous de","pl":"pod, poniżej","tr":"altında","it":"sotto, al di sotto","ro":"sub, dedesubt","bg":"под","hu":"alatt","el":"κάτω από","da":"under, nedenunder","lv":"zem, apakšā","lt":"po, žemiau","pt":"sob, abaixo de","sk":"pod","sl":"pod","fi":"alla","hr":"ispod","cs":"pod","sv":"under, nedanför","et":"all, allpool","hi":"के नीचे","bn":"নিচে","ar":"تحت, أسفل","fa":"در زیر","ur":"کے نیچے","id":"di bawah","vi":"bên dưới","th":"ข้างใต้, ภายใต้","ko":"아래에","ja":"〜の下に","zh":"在…下面","kk":"астында"},
  "cobblers": {"ru":"сапожники, башмачники","uk":"шевці, чоботарі","en":"cobblers, shoemakers","de":"Schuster","es":"zapateros","fr":"cordonniers","pl":"szewcy","tr":"ayakkabıcılar","it":"calzolai","ro":"cizmari","bg":"обущари","hu":"cipészek","el":"υποδηματοποιοί, τσαγκάρηδες","da":"skomagere","lv":"kurpnieki","lt":"batsiuviai","pt":"sapateiros","sk":"obuvníci","sl":"čevljarji","fi":"suutarit","hr":"postolari","cs":"ševci, obuvníci","sv":"skomakare","et":"kingsepad","hi":"मोची","bn":"মুচি","ar":"إسكافيون","fa":"پینه‌دوزها, کفاش‌ها","ur":"موچی","id":"tukang sepatu","vi":"thợ đóng giày","th":"ช่างทำรองเท้า","ko":"구두장이들","ja":"靴職人たち","zh":"补鞋匠","kk":"етікшілер"},
  "delight": {"ru":"восторг, радость","uk":"захват, радість","en":"delight, joy","de":"Freude, Entzücken","es":"deleite, alegría","fr":"joie, ravissement","pl":"zachwyt, radość","tr":"sevinç, keyif","it":"gioia, delizia","ro":"încântare, bucurie","bg":"възторг, радост","hu":"öröm, gyönyör","el":"χαρά, ευχαρίστηση","da":"glæde, henrykkelse","lv":"sajūsma, prieks","lt":"džiaugsmas, pasigėrėjimas","pt":"alegria, encanto","sk":"radosť, nadšenie","sl":"navdušenje, veselje","fi":"ilo, ihastus","hr":"oduševljenje, radost","cs":"radost, potěšení","sv":"förtjusning, glädje","et":"rõõm, vaimustus","hi":"आनंद, खुशी","ar":"بهجة, سرور","fa":"شادی, شعف","ur":"خوشی، مسرت","id":"kegembiraan","vi":"niềm vui sướng","th":"ความปีติยินดี","ko":"기쁨, 환희","ja":"喜び、大喜び","bn":"আনন্দ","zh":"欣喜，快乐","kk":"қуаныш, шаттық"},
  "elves": {"ru":"эльфы","uk":"ельфи","en":"elves","de":"Elfen, Wichtelmännchen","es":"duendes, elfos","fr":"lutins, elfes","pl":"elfy, skrzaty","tr":"elfler, cinler","it":"elfi, folletti","ro":"elfi, spiriduși","bg":"елфи","hu":"manók, tündék","el":"ξωτικά","da":"alfer, nisser","lv":"elfi, rūķi","lt":"elfai, nykštukai","pt":"duendes, elfos","sk":"škriatkovia, elfovia","sl":"škratje, vilini","fi":"tontut, haltiat","hr":"vilenjaci","cs":"skřítkové, elfové","sv":"tomtar, alver","et":"päkapikud, haldjad","hi":"बौने, कल्पित बौने","bn":"এলফ, বামন","ar":"أقزام، جنّ","fa":"جن‌ها, کوتوله‌ها","ur":"بونے، پُراسرار بونے","id":"kurcaci, peri","vi":"yêu tinh, chú lùn","th":"เอลฟ์, ภูตจิ๋ว","ko":"요정들","ja":"小人たち、エルフ","zh":"小精灵","kk":"эльфтер"},
  "eve": {"ru":"канун","uk":"переддень","en":"eve","de":"Vorabend","es":"víspera","fr":"veille","pl":"wigilia, przeddzień","tr":"arife, önceki akşam","it":"vigilia","ro":"ajun","bg":"навечерие","hu":"előeste","el":"παραμονή","da":"aften, dagen før","lv":"priekšvakars","lt":"išvakarės","pt":"véspera","sk":"predvečer","sl":"predvečer","fi":"aatto","hr":"uoči, badnjak","cs":"předvečer","sv":"afton","et":"eelõhtu","hi":"पूर्व संध्या","ar":"عشية, ليلة","bn":"আগের সন্ধ্যা","fa":"شبِ قبل, آستانه","ur":"شام، پہلی رات","id":"malam menjelang","vi":"đêm trước","th":"คืนก่อนวันสำคัญ","ko":"전날 밤, 이브","ja":"前夜、イブ","zh":"前夕","kk":"қарсаң"},
  "hanging": {"ru":"висящий, вешающий","uk":"висячий, вішаючи","en":"hanging","de":"hängend","es":"colgando","fr":"pendu, accroché","pl":"wiszący","tr":"asılı, asan","it":"appeso","ro":"atârnat","bg":"висящ","hu":"lógó, akasztott","el":"κρεμασμένος","da":"hængende","lv":"karājas, piekārts","lt":"kabantis","pt":"pendurado","sk":"visiaci","sl":"viseč","fi":"riippuva","hr":"viseći","cs":"visící","sv":"hängande","et":"rippuv","hi":"लटकता हुआ","bn":"ঝুলন্ত","ar":"معلق","fa":"آویزان","ur":"لٹکتا ہوا","id":"menggantung","vi":"treo, đang treo","th":"ห้อย, แขวน","ko":"걸려 있는","ja":"ぶら下がっている","zh":"悬挂着的","kk":"ілінген, ілулі"},
  "masterpiece": {"ru":"шедевр","uk":"шедевр","en":"masterpiece","de":"Meisterwerk","es":"obra maestra","fr":"chef-d'œuvre","pl":"arcydzieło","tr":"şaheser, başyapıt","it":"capolavoro","ro":"capodoperă","bg":"шедьовър","hu":"remekmű","el":"αριστούργημα","da":"mesterværk","lv":"meistardarbs","lt":"šedevras","pt":"obra-prima","sk":"majstrovské dielo","sl":"mojstrovina","fi":"mestariteos","hr":"remek-djelo","cs":"mistrovské dílo","sv":"mästerverk","et":"meistriteos","hi":"उत्कृष्ट कृति","bn":"মাস্টারপিস, সেরা সৃষ্টি","ar":"تحفة فنية","fa":"شاهکار","ur":"شاہکار","id":"mahakarya","vi":"kiệt tác","th":"ผลงานชิ้นเอก","ko":"걸작","ja":"傑作","zh":"杰作","kk":"шедевр, жауһар туынды"},
  "onward": {"ru":"вперёд, впредь","uk":"вперед, надалі","en":"onward, forward","de":"vorwärts, fortan","es":"en adelante, hacia adelante","fr":"en avant, désormais","pl":"naprzód, odtąd","tr":"ileriye doğru, bundan sonra","it":"avanti, in poi","ro":"înainte, de atunci","bg":"напред, нататък","hu":"tovább, előre","el":"εμπρός, έκτοτε","da":"fremad","fi":"eteenpäin","sv":"framåt","hr":"naprijed, nadalje","lv":"uz priekšu","lt":"tolyn, pirmyn","pt":"em diante","sk":"ďalej, vpred","sl":"naprej","et":"edasi","cs":"kupředu, nadále","hi":"आगे, इसके बाद","bn":"সামনে, এরপর থেকে","ar":"إلى الأمام, فصاعدا","fa":"به پیش, از آن پس","ur":"آگے، اس کے بعد","id":"ke depan, seterusnya","vi":"trở đi, về phía trước","th":"ไปข้างหน้า, เป็นต้นไป","ko":"앞으로, 그 이후로","ja":"前へ、以降","zh":"向前，此后","kk":"алға, бұдан былай"},
  "ragged": {"ru":"рваный, в лохмотьях","uk":"обірваний, рваний","en":"ragged, tattered","de":"zerlumpt","es":"harapiento, raído","fr":"en haillons, déchiré","pl":"obszarpany, podarty","tr":"yırtık pırtık","it":"lacero, stracciato","ro":"zdrențuit","bg":"дрипав, скъсан","hu":"rongyos","el":"κουρελιασμένος","da":"pjaltet, laset","lv":"noskrandis, saplēsts","lt":"suplyšęs, apdriskęs","pt":"esfarrapado, rasgado","sk":"roztrhaný","sl":"raztrgan, cunjast","fi":"ryysyinen","hr":"poderan, otrcan","cs":"rozedraný, otrhaný","sv":"trasig, sliten","et":"räbaldunud, katkine","hi":"फटा-पुराना","bn":"ছেঁড়াখোঁড়া","ar":"رث، ممزق","fa":"ژنده, پاره","ur":"پھٹا پرانا","id":"compang-camping","vi":"rách rưới","th":"ขาดวิ่น, ปะชุน","ko":"누더기의, 낡은","ja":"ぼろぼろの","zh":"破烂的","kk":"жыртық, алба-жұлба"},
  "sew": {"ru":"шить","uk":"шити","en":"sew","de":"nähen","es":"coser","fr":"coudre","pl":"szyć","tr":"dikmek","it":"cucire","ro":"a coase","bg":"шия","hu":"varrni","el":"ράβω","da":"sy","lv":"šūt","lt":"siūti","pt":"costurar","sk":"šiť","sl":"šivati","fi":"ommella","hr":"šivati","cs":"šít","sv":"sy","et":"õmblema","hi":"सिलना","bn":"সেলাই করা","ar":"يخيط","fa":"دوختن","ur":"سینا","id":"menjahit","vi":"khâu, may","th":"เย็บ","ko":"바느질하다","ja":"縫う","zh":"缝制","kk":"тігу"},
  "sewn": {"ru":"сшитый","uk":"зшитий, пошитий","en":"sewn, stitched","de":"genäht","es":"cosido","fr":"cousu","pl":"zszyty, uszyty","tr":"dikilmiş","it":"cucito","ro":"cusut","bg":"ушит","hu":"varrott","el":"ραμμένος","da":"syet","lv":"sašūts","lt":"siūtas","pt":"costurado","sk":"zošitý, ušitý","sl":"sešit","fi":"ommeltu","hr":"sašiven","cs":"sešitý, ušitý","sv":"sydd","et":"õmmeldud","hi":"सिला हुआ","bn":"সেলাই করা","ar":"مخيط","fa":"دوخته شده","ur":"سِلا ہوا","id":"dijahit","vi":"được khâu","th":"เย็บแล้ว","ko":"꿰매진","ja":"縫われた","zh":"缝好的","kk":"тігілген"},
  "shivering": {"ru":"дрожащий, дрожа от холода","uk":"тремтячий, тремтячи","en":"shivering","de":"zitternd","es":"temblando","fr":"frissonnant","pl":"drżący","tr":"titreyen","it":"tremante","ro":"tremurând","bg":"треперещ","hu":"reszkető","el":"τρέμοντας","da":"rystende","lv":"trīcošs","lt":"drebantis","pt":"tremendo","sk":"trasúci sa","sl":"drgetajoč","fi":"vapiseva","hr":"drhtav","cs":"třesoucí se","sv":"huttrande","et":"värisev","hi":"कांपता हुआ","bn":"কাঁপতে থাকা","ar":"يرتجف","fa":"لرزان","ur":"کانپتا ہوا","id":"menggigil","vi":"run rẩy","th":"ตัวสั่น","ko":"떨고 있는","ja":"震えている","zh":"发抖的","kk":"дірілдеген"},
  "shoemaker": {"ru":"сапожник, башмачник","uk":"швець, чоботар","en":"shoemaker","de":"Schuhmacher","es":"zapatero","fr":"cordonnier","pl":"szewc","tr":"ayakkabıcı","it":"calzolaio","ro":"cizmar","bg":"обущар","hu":"cipész","el":"τσαγκάρης","da":"skomager","lv":"kurpnieks","lt":"batsiuvys","pt":"sapateiro","sk":"obuvník","sl":"čevljar","fi":"suutari","hr":"postolar","cs":"obuvník, švec","sv":"skomakare","et":"kingsepp","hi":"मोची, जूता बनाने वाला","bn":"মুচি, জুতার কারিগর","ar":"صانع أحذية، إسكافي","fa":"کفاش","ur":"موچی، جوتا ساز","id":"pembuat sepatu","vi":"thợ đóng giày","th":"ช่างทำรองเท้า","ko":"구두장이","ja":"靴屋、靴職人","zh":"鞋匠","kk":"етікші"},
  "stitch": {"ru":"стежок, шов","uk":"стібок, шов","en":"stitch","de":"Stich, Naht","es":"puntada","fr":"point de couture","pl":"ścieg","tr":"dikiş","it":"punto","ro":"cusătură","bg":"бод, шев","hu":"öltés","el":"βελονιά","da":"sting","lv":"dūriens, vīle","lt":"dygsnis","pt":"ponto","sk":"steh","sl":"šiv","fi":"pisto, ommel","hr":"šav, bod","cs":"steh","sv":"stygn","et":"piste","hi":"टांका, सिलाई","bn":"সেলাইয়ের ফোঁড়","ar":"غرزة","fa":"کوک, بخیه","ur":"ٹانکا","id":"jahitan","vi":"mũi khâu","th":"ฝีเข็ม, ตะเข็บ","ko":"바늘땀","ja":"縫い目","zh":"针脚，缝线","kk":"тігіс, шанду"},
  "workbench": {"ru":"верстак, рабочий стол","uk":"верстат, робочий стіл","en":"workbench","de":"Werkbank","es":"banco de trabajo","fr":"établi","pl":"stół warsztatowy","tr":"çalışma tezgahı","it":"banco da lavoro","ro":"banc de lucru","bg":"работна маса","hu":"munkapad","el":"πάγκος εργασίας","da":"arbejdsbænk","lv":"darbagalds","lt":"darbastalis","pt":"bancada de trabalho","sk":"pracovný stôl","sl":"delovna miza","fi":"työpöytä","hr":"radni stol","cs":"pracovní stůl","sv":"arbetsbänk","et":"töölaud","hi":"कार्य-मेज़","bn":"কাজের টেবিল","ar":"طاولة عمل","fa":"میز کار","ur":"کام کی میز","id":"meja kerja","vi":"bàn làm việc","th":"โต๊ะทำงาน","ko":"작업대","ja":"作業台","zh":"工作台","kk":"жұмыс үстелі"}
};

const IRREGULAR_VERBS_MAP = {
  'am': 'be', 'is': 'be', 'are': 'be', 'was': 'be', 'were': 'be', 'been': 'be',
  'has': 'have', 'had': 'have', 'having': 'have',
  'does': 'do', 'did': 'do', 'doing': 'do', 'done': 'do',
  'goes': 'go', 'went': 'go', 'gone': 'go', 'going': 'go',
  'said': 'say', 'spoke': 'speak', 'spoken': 'speak', 'threw': 'throw', 'thrown': 'throw', 'says': 'say', 'saying': 'say',
  'gave': 'give', 'given': 'give', 'gives': 'give', 'giving': 'give',
  'came': 'come', 'comes': 'come', 'coming': 'come',
  'drank': 'drink', 'drunk': 'drink', 'drinks': 'drink', 'drinking': 'drink',
  'saw': 'see', 'seen': 'see', 'sees': 'see', 'seeing': 'see',
  'became': 'become', 'becomes': 'become', 'becoming': 'become',
  'began': 'begin', 'begun': 'begin', 'begins': 'begin', 'beginning': 'begin',
  'brought': 'bring', 'brings': 'bring', 'bringing': 'bring',
  'built': 'build', 'builds': 'build', 'building': 'build',
  'caught': 'catch', 'catches': 'catch', 'catching': 'catch',
  'fell': 'fall', 'fallen': 'fall', 'falls': 'fall', 'falling': 'fall',
  'felt': 'feel', 'feels': 'feel', 'feeling': 'feel',
  'flew': 'fly', 'flown': 'fly', 'flies': 'fly', 'flying': 'fly',
  'found': 'find', 'finds': 'find', 'finding': 'find',
  'got': 'get', 'gotten': 'get', 'gets': 'get', 'getting': 'get',
  'grew': 'grow', 'grown': 'grow', 'grows': 'grow', 'growing': 'grow',
  'heard': 'hear', 'hears': 'hear', 'hearing': 'hear',
  'hung': 'hang', 'hangs': 'hang', 'hanging': 'hang',
  'kept': 'keep', 'keeps': 'keep', 'keeping': 'keep',
  'knew': 'know', 'known': 'know', 'knows': 'know', 'knowing': 'know',
  'made': 'make', 'makes': 'make', 'making': 'make',
  'ran': 'run', 'runs': 'run', 'running': 'run',
  'sat': 'sit', 'sits': 'sit', 'sitting': 'sit',
  'shone': 'shine', 'shines': 'shine', 'shining': 'shine',
  'shaken': 'shake', 'shook': 'shake', 'shakes': 'shake',
  'stood': 'stand', 'stands': 'stand', 'standing': 'stand',
  'struck': 'strike', 'strikes': 'strike', 'striking': 'strike',
  'stuck': 'stick', 'sticks': 'stick', 'sticking': 'stick',
  'took': 'take', 'taken': 'take', 'takes': 'take', 'taking': 'take',
  'told': 'tell', 'tells': 'tell', 'telling': 'tell',
  'sent': 'send', 'sends': 'send', 'sending': 'send',
  'slept': 'sleep', 'sleeps': 'sleep', 'sleeping': 'sleep',
  'thought': 'think', 'thinks': 'think', 'thinking': 'think',
  'won': 'win', 'wins': 'win', 'winning': 'win',
  'wrote': 'write', 'written': 'write', 'writes': 'write',
  'lost': 'lose', 'loses': 'lose', 'losing': 'lose',
  'left': 'leave', 'leaves': 'leave', 'leaving': 'leave',
  'met': 'meet', 'meets': 'meet', 'meeting': 'meet',
  'paid': 'pay', 'pays': 'pay', 'paying': 'pay',
  'read': 'read', 'reads': 'read', 'reading': 'read',
  'sold': 'sell', 'sells': 'sell', 'selling': 'sell',
  'spent': 'spend', 'spends': 'spend', 'spending': 'spend',
  'understood': 'understand', 'understands': 'understand',
  'held': 'hold', 'holds': 'hold', 'holding': 'hold',
  'men': 'man men', 'children': 'child',
  'lying': 'lie', 'eat': 'eat',
  'fitting': 'fit', 'fitted': 'fit',
  'putting': 'put', 'stepped': 'step', 'stopped': 'stop',
  'begged': 'beg', 'replied': 'reply', 'carried': 'carry', 'tried': 'try',
  'worries': 'worry', 'worry': 'worry', 'promised': 'promise',
  'terrified': 'terrify', 'sallied': 'sally', 'spanning': 'span',
  'shipping': 'ship', 'restarting': 'restart',
  'blew': 'blow', 'bought': 'buy', 'broke': 'break', 'drove': 'drive', 'eaten': 'eat',
  'forgot': 'forget', 'fought': 'fight', 'hid': 'hide', 'laid': 'lay', 'lent': 'lend',
  'lit': 'light', 'rang': 'ring', 'ridden': 'ride', 'rode': 'ride', 'risen': 'rise',
  'rung': 'ring', 'sang': 'sing', 'shut': 'shut', 'sped': 'speed', 'stole': 'steal',
  'swept': 'sweep', 'taught': 'teach', 'wept': 'weep', 'wore': 'wear', 'worn': 'wear',
  'mice': 'mouse', 'geese': 'goose', 'worse': 'bad',
};

const SPELLING_VARIANTS_MAP = {
  'practise': 'practice',
  'theatre': 'theater',
};



let _dictionaryCache = null;
let _wordLookupMap = null;
let _dictMapLang = null;

export function clearStoryWordCache() {
  _wordLookupMap = null;
  _dictionaryCache = null;
  _dictMapLang = null;
}

if (typeof window !== 'undefined') {
  window.addEventListener('myduo:lang_changed', () => {
    clearStoryWordCache();
  });
}

export async function getOrBuildDictionary(activeLang) {
  const currentLang = activeLang || getInterfaceLanguage();
  if (_wordLookupMap && _dictMapLang === currentLang && _wordLookupMap.size > 0) {
    return _wordLookupMap;
  }
  clearStoryWordCache();
  _dictMapLang = currentLang;

  try {
    const res = await getWords(true);
    const list = Array.isArray(res) ? res : (res?.data || []);
    _dictionaryCache = list;
    _wordLookupMap = new Map();
    list.forEach(w => {
      if (w && w.word) {
        _wordLookupMap.set(String(w.word).toLowerCase().trim(), w);
      }
    });
  } catch (e) {
    _wordLookupMap = new Map();
  }
  return _wordLookupMap;
}

export function resolveWord(rawWord, dictMap, lang) {
  let clean = String(rawWord || '')
    .toLowerCase()
    .replace(/[\u2018\u2019\u02BC\u02BB]/g, "'")
    .replace(/[^a-z'-]/g, '')
    .trim()
    .replace(/^['-]+|['-]+$/g, '');
  if (!clean) return null;

  const getTrans = (w) => {
    if (!w) return '';
    if (lang === 'en') {
      return (w.translations && w.translations.en) ? w.translations.en : (w.word || clean);
    }
    if (w.translations && typeof w.translations === 'object' && w.translations[lang]) {
      return w.translations[lang];
    }
    const t = getWordTranslation(w, lang);
    if (t) return t;
    if (lang === 'ru' && w.translation) return w.translation;
    return '';
  };

  // 1. Direct dictionary match
  if (dictMap.has(clean)) {
    const w = dictMap.get(clean);
    return {
      id: w.id,
      word: clean,
      transcription: w.transcription || '',
      translation: getTrans(w),
      isFromDict: true,
      rawObj: w
    };
  }

  // 2. Direct function / story words map (pronouns, contractions, names, function words across all 36 locales)
  const baseLang = String(lang || 'ru').toLowerCase().split('-')[0];
  if (FUNCTION_WORDS_MAP[clean]) {
    const entry = FUNCTION_WORDS_MAP[clean];
    const trans = entry[lang] || entry[baseLang] || (lang === 'ru' ? entry['ru'] : '') || (lang === 'en' ? entry['en'] : '') || '';
    return {
      id: null,
      word: clean,
      transcription: '',
      translation: trans,
      isFromDict: false,
      rawObj: null
    };
  }

  // 2b. Quiz & grammar popover words map (all 36 locales, not added to flashcards)
  if (QUIZ_WORDS_MAP[clean]) {
    const entry = QUIZ_WORDS_MAP[clean];
    const trans = entry[lang] || entry[baseLang] || entry['en'] || '';
    return {
      id: null,
      word: clean,
      baseForm: entry.base || '',
      transcription: '',
      translation: trans,
      isFromDict: false,
      rawObj: null
    };
  }

  // 3. Possessive 's (e.g. dragon's -> dragon)
  if (clean.endsWith("'s")) {
    const base = clean.slice(0, -2);
    const resolvedBase = resolveWord(base, dictMap, lang);
    if (resolvedBase && resolvedBase.translation) {
      return {
        ...resolvedBase,
        word: clean
      };
    }
  }

  // 4. UK / US spelling variants
  if (SPELLING_VARIANTS_MAP[clean]) {
    const alt = SPELLING_VARIANTS_MAP[clean];
    const resolvedAlt = resolveWord(alt, dictMap, lang);
    if (resolvedAlt && resolvedAlt.translation) {
      return {
        ...resolvedAlt,
        word: clean
      };
    }
  }

  // 5. Comparatives (-er) & Superlatives (-est)
  if (clean.endsWith('est') || clean.endsWith('er')) {
    const candidates = clean.endsWith('est')
      ? [clean.slice(0, -3), clean.slice(0, -2), clean.slice(0, -4) + 'y', clean.slice(0, -4)]
      : [clean.slice(0, -2), clean.slice(0, -1), clean.slice(0, -3) + 'y', clean.slice(0, -3)];
    for (const cand of candidates) {
      if (dictMap.has(cand)) {
        const w = dictMap.get(cand);
        return {
          id: w.id,
          word: clean,
          transcription: w.transcription || '',
          translation: getTrans(w),
          isFromDict: true,
          rawObj: w
        };
      }
    }
  }

  // 6. Irregular verbs & inflections
  if (IRREGULAR_VERBS_MAP[clean] && dictMap.has(IRREGULAR_VERBS_MAP[clean])) {
    const baseWord = IRREGULAR_VERBS_MAP[clean];
    const w = dictMap.get(baseWord);
    return {
      id: w.id,
      word: clean,
      baseForm: baseWord !== clean ? baseWord : '',
      transcription: w.transcription || '',
      translation: getTrans(w),
      isFromDict: true,
      rawObj: w
    };
  }

  // 7. Regular morphology: plurals & 3rd person -s/-es/-ies/-ves, -ed/-ied, -ing, -ly
  const candidates = [];
  if (clean.endsWith('ies')) candidates.push(clean.slice(0, -3) + 'y');
  if (clean.endsWith('ves')) {
    candidates.push(clean.slice(0, -3) + 'f');
    candidates.push(clean.slice(0, -3) + 'fe');
  }
  if (clean.endsWith('s') && !clean.endsWith('ss')) candidates.push(clean.slice(0, -1));
  if (clean.endsWith('es')) candidates.push(clean.slice(0, -2));
  if (clean.endsWith('ing')) {
    candidates.push(clean.slice(0, -3));
    candidates.push(clean.slice(0, -3) + 'e');
    if (clean.length > 5 && clean[clean.length - 4] === clean[clean.length - 5]) {
      candidates.push(clean.slice(0, -4));
    }
  }
  if (clean.endsWith('ied')) candidates.push(clean.slice(0, -3) + 'y');
  if (clean.endsWith('ed')) {
    candidates.push(clean.slice(0, -2));
    candidates.push(clean.slice(0, -1));
    if (clean.length > 4 && clean[clean.length - 3] === clean[clean.length - 4]) {
      candidates.push(clean.slice(0, -3));
    }
  }
  if (clean.endsWith('ly')) candidates.push(clean.slice(0, -2));

  for (const cand of candidates) {
    if (dictMap.has(cand)) {
      const w = dictMap.get(cand);
      return {
        id: w.id,
        word: clean,
        baseForm: cand !== clean ? cand : '',
        transcription: w.transcription || '',
        translation: getTrans(w),
        isFromDict: true,
        rawObj: w
      };
    }
  }

  // 8. Fallback
  return {
    id: null,
    word: clean,
    transcription: '',
    translation: '',
    isFromDict: false,
    rawObj: null
  };
}


export function showStoryToast(message) {
  const existing = document.querySelector('.story-milestone-toast');
  if (existing) existing.remove();

  const toast = document.createElement('div');
  toast.className = 'story-milestone-toast';
  toast.textContent = message;
  document.body.appendChild(toast);

  setTimeout(() => {
    toast.classList.add('show');
  }, 10);

  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 250);
  }, 2200);
}

export const UNLOCKED_STORY_MODAL_I18N = {
  ru: { msg: 'Вы открыли новый текст «{title}»' },
  uk: { msg: 'Ви відкрили новий текст «{title}»' },
  en: { msg: 'You unlocked a new story "{title}"' },
  de: { msg: 'Du hast einen neuen Text „{title}“ freigeschaltet' },
  es: { msg: 'Has desbloqueado un nuevo texto «{title}»' },
  fr: { msg: 'Vous avez débloqué un nouveau texte « {title} »' },
  pl: { msg: 'Odblokowano nowy tekst „{title}”' },
  tr: { msg: 'Yeni bir metin açtınız: "{title}"' },
  it: { msg: 'Hai sbloccato un nuovo testo «{title}»' },
  ro: { msg: 'Ai deblocat un text nou „{title}”' },
  bg: { msg: 'Отключихте нов текст „{title}“' },
  hu: { msg: 'Új szöveget oldottál fel: „{title}”' },
  el: { msg: 'Ξεκλειδώσατε ένα νέο κείμενο «{title}»' },
  da: { msg: 'Du har låst op for en ny tekst "{title}"' },
  lv: { msg: 'Jūs atbloķējāt jaunu tekstu “{title}”' },
  lt: { msg: 'Atrakinote naują tekstą „{title}“' },
  pt: { msg: 'Você desbloqueou um novo texto "{title}"' },
  sk: { msg: 'Odomkli ste nový text „{title}“' },
  sl: { msg: 'Odklenili ste novo besedilo »{title}«' },
  fi: { msg: 'Avasit uuden tekstin ”{title}”' },
  hr: { msg: 'Otključali ste novi tekst „{title}”' },
  cs: { msg: 'Odemkli jste nový text „{title}“' },
  sv: { msg: 'Du har låst upp en ny text "{title}"' },
  et: { msg: 'Avasite uue teksti „{title}”' },
  hi: { msg: 'आपने नया पाठ "{title}" अनलॉक किया है' },
  bn: { msg: 'আপনি নতুন পাঠ "{title}" আনলক করেছেন' },
  ar: { msg: 'لقد فتحت نصًا جديدًا "{title}"' },
  fa: { msg: 'شما متن جدید «{title}» را باز کردید' },
  ur: { msg: 'آپ نے نیا متن "{title}" ان لاک کر لیا ہے' },
  id: { msg: 'Anda membuka teks baru "{title}"' },
  vi: { msg: 'Bạn đã mở khóa bài đọc mới "{title}"' },
  th: { msg: 'คุณปลดล็อกบทอ่านใหม่ "{title}" แล้ว' },
  ko: { msg: '새 텍스트 "{title}"을(를) 잠금 해제했습니다' },
  ja: { msg: '新しいテキスト「{title}」が解放されました' },
  zh: { msg: '您已解锁新文章《{title}》' },
  kk: { msg: 'Сіз жаңа «{title}» мәтінін аштыңыз' }
};

export function showMilestoneUnlockedModal(milestone = 50) {
  const existing = document.querySelector('#milestone-unlocked-notice-modal');
  if (existing) existing.remove();

  const currentMilestone = Number.isFinite(Number(milestone)) ? Number(milestone) : 50;
  const storyData = MILESTONE_STORIES[currentMilestone] || MILESTONE_STORIES[50];
  if (!storyData) return;

  if (typeof window !== 'undefined' && window.trackScreen) {
    window.trackScreen('modal_milestone_unlocked', 'MilestoneUnlockedModal', { milestone: currentMilestone });
  }
  if (typeof window !== 'undefined' && window.trackEvent) {
    window.trackEvent('milestone_story_unlocked_shown', {
      milestone: currentMilestone,
      title: storyData.title || '',
    });
  }

  const lang = (getInterfaceLanguage() || 'ru').toLowerCase().split(/[-_]/)[0];
  const strings = getStoryStrings(lang);
  const noticeStrings = UNLOCKED_STORY_MODAL_I18N[lang] || UNLOCKED_STORY_MODAL_I18N.ru;
  const isRtl = lang === 'ar' || lang === 'fa' || lang === 'ur';

  const storyTitleText = strings[storyData.titleKey] || storyData.title || '';
  const badgeText = strings[storyData.badgeKey] || `🏆 ${currentMilestone}`;
  const fullMessage = noticeStrings.msg.replace('{title}', storyTitleText);

  const escapeHtml = (str) =>
    String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  const modal = document.createElement('div');
  modal.id = 'milestone-unlocked-notice-modal';
  modal.className = 'modal-overlay';
  modal.dir = isRtl ? 'rtl' : 'ltr';
  modal.style.cssText = 'position: fixed; inset: 0; z-index: 100000; display: flex; align-items: center; justify-content: center; background: rgba(10, 15, 29, 0.78); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px); padding: 16px; box-sizing: border-box;';

  modal.innerHTML = `
    <div class="modal-content" style="position: relative; text-align: center; max-width: 350px; width: 100%; padding: 26px 20px 22px; border-radius: 22px; box-sizing: border-box; background: var(--bg-card, #1e293b); border: 1.5px solid rgba(251, 191, 36, 0.35); box-shadow: 0 20px 45px rgba(0, 0, 0, 0.55); animation: scaleUp 0.22s ease;">
      <button type="button" id="milestone-notice-close-btn" aria-label="Close" style="position: absolute; top: 10px; inset-inline-end: 10px; background: rgba(255, 255, 255, 0.08); border: none; color: #94a3b8; width: 32px; height: 32px; min-width: 32px; border-radius: 50%; font-size: 20px; line-height: 1; display: flex; align-items: center; justify-content: center; cursor: pointer; padding: 0;">&times;</button>
      <div style="font-size: 46px; margin-bottom: 10px; line-height: 1;">📖</div>
      <div style="display: inline-block; font-size: 11.5px; font-weight: 700; text-transform: uppercase; color: #f59e0b; background: rgba(245, 158, 11, 0.15); border: 1px solid rgba(245, 158, 11, 0.35); padding: 4px 12px; border-radius: 999px; margin-bottom: 12px;">
        ${escapeHtml(badgeText)}
      </div>
      <h3 style="font-size: 16.5px; font-weight: 700; line-height: 1.45; margin: 0 0 20px; color: var(--text-main, #f8fafc);">
        ${escapeHtml(fullMessage)}
      </h3>
      <div style="display: flex; flex-direction: column; gap: 8px;">
        <button type="button" class="primary-button btn-green" id="milestone-notice-read-btn" style="min-height: 44px; font-size: 15px; font-weight: 700; width: 100%; border-radius: 12px;">
          📖 ${escapeHtml(strings.readStoryBtn || 'Читать')}
        </button>
      </div>
    </div>
  `;

  document.body.appendChild(modal);

  const closeNotice = () => {
    modal.remove();
  };

  modal.querySelector('#milestone-notice-close-btn')?.addEventListener('click', closeNotice);
  modal.querySelector('#milestone-notice-read-btn')?.addEventListener('click', () => {
    if (typeof window !== 'undefined' && window.trackEvent) {
      window.trackEvent('milestone_story_unlocked_read', {
        milestone: currentMilestone,
        title: storyData.title || '',
      });
    }
    closeNotice();
    showMilestoneStoryModal(currentMilestone);
  });
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeNotice();
  });
}

/**
 * Show the Milestone Story Reader modal
 * @param {number} milestone - 100 to 800
 */
export async function showMilestoneStoryModal(milestone = 0) {
  const existing = document.querySelector('#milestone-story-modal-overlay');
  if (existing) existing.remove();

  const currentMilestone = Number.isFinite(Number(milestone)) ? Number(milestone) : 0;
  const storyData = MILESTONE_STORIES[currentMilestone] || MILESTONE_STORIES[0];
  const story = storyData;
  const storySlug = currentMilestone === 2
    ? 'elves_shoemaker'
    : currentMilestone === 1
      ? 'aladdin'
      : currentMilestone === 0
        ? 'japanese_fairy_tale'
        : `milestone_${currentMilestone}`;

  if (storyData.isProOnly && !isProActive()) {
    ProService.openPaywall('aladdin_story_pro');
    return;
  }

  if (storyData.isAdUnlockable && !isProActive() && localStorage.getItem(storyData.adUnlockStorageKey) !== 'true') {
    AdService.showStoryTranslationRewardedAd(storyData.title).then((adRes) => {
      if (adRes && (adRes.success || adRes.rewardEarned)) {
        try { localStorage.setItem(storyData.adUnlockStorageKey, 'true'); } catch (_) {}
        showMilestoneStoryModal(currentMilestone);
      } else if (adRes && adRes.isOffline) {
        showStoryToast(t('ad_offline_notice') || 'No internet connection');
      }
    }).catch(() => {});
    return;
  }

  if (typeof window !== 'undefined' && window.trackScreen) {
    window.trackScreen(`story_reader_${storySlug}`, 'MilestoneStoryModal', {
      milestone: currentMilestone,
      story_id: storySlug,
    });
  }
  if (typeof window !== 'undefined' && window.trackEvent) {
    window.trackEvent('story_opened', {
      milestone: currentMilestone,
      story_id: storySlug,
      title: storyData.title || '',
      is_pro: isProActive(),
    });
  }

  const lang = getInterfaceLanguage();
  const strings = getStoryStrings(lang);

  // Non-blocking async preload for 0ms instant modal display
  let dictMap = _wordLookupMap;
  const dictPromise = getOrBuildDictionary(lang).then((m) => {
    dictMap = m;
    return m;
  }).catch(() => new Map());

  let favSet = new Set();
  try {
    const favs = getUserFavorites();
    if (Array.isArray(favs)) {
      favs.forEach(f => favSet.add(String(f.id || f)));
    }
  } catch (e) {}

  const escapeHtml = (str) =>
    String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  const clickedWords = new Set();
  const overlay = document.createElement('div');
  overlay.id = 'milestone-story-modal-overlay';
  overlay.className = 'milestone-story-modal-overlay';

  // Full translation HTML
  const translatedParas = strings[storyData.translationKey] || [];
  const translationParagraphsHtml = Array.isArray(translatedParas)
    ? translatedParas.map(tp => `<p class="story-translation-para">${tp}</p>`).join('')
    : `<p class="story-translation-para">${translatedParas}</p>`;
  const translationParagraphs = Array.isArray(translatedParas)
    ? translatedParas
    : (translatedParas ? [translatedParas] : []);

  // Build story HTML tokens
  const paragraphsHtml = storyData.paragraphs.map((p, pIdx) => {
    const normalizedP = p.replace(/[\u2018\u2019\u02BC\u02BB]/g, "'");
    const tokens = normalizedP.match(/[a-zA-Z'-]+|[^a-zA-Z'-]+/g) || [normalizedP];
    const tokensHtml = tokens.map((token, tIdx) => {
      const isWord = /[a-zA-Z]/.test(token);
      if (!isWord) {
        return `<span class="story-punct">${token}</span>`;
      }
      return `<span class="story-word-token" data-word="${token}" data-pidx="${pIdx}" data-tidx="${tIdx}">${token}</span>`;
    }).join('');
    const paraTranslation = (storyData.hideFullTranslation && translationParagraphs[pIdx]) ? translationParagraphs[pIdx] : '';
    const transBtnHtml = paraTranslation
      ? ` <button type="button" class="story-para-trans-btn" data-pidx="${pIdx}" aria-label="Translate paragraph">🌐</button>`
      : '';
    const transBoxHtml = paraTranslation
      ? `<div class="story-para-translation-box" id="story-para-trans-${pIdx}" style="display: none;">${escapeHtml(paraTranslation)}</div>`
      : '';
    return `<p class="story-paragraph" data-pidx="${pIdx}">${tokensHtml}${transBtnHtml}</p>${transBoxHtml}`;
  }).join('');

  const badgeText = strings[storyData.badgeKey] || strings.badge || `🏆 ${currentMilestone} слов`;
  const storyTitleText = strings[storyData.titleKey] || storyData.title;
  const storyTitle = storyTitleText;

  let headerTitleHtml = escapeHtml(storyTitleText);
  const byMatch = storyTitleText.match(/^(.*?)\s+(by\s+.*)$/i);
  if (byMatch) {
    headerTitleHtml = `<span>${escapeHtml(byMatch[1])}</span><span style="display: block; font-size: 13.5px; font-weight: 500; opacity: 0.85; margin-top: 3px;">${escapeHtml(byMatch[2])}</span>`;
  }

  overlay.innerHTML = `
    <style>
      .milestone-story-modal-overlay {
        position: fixed;
        inset: 0;
        z-index: 100000;
        display: flex;
        align-items: center;
        justify-content: center;
        background: rgba(10, 15, 29, 0.85);
        backdrop-filter: blur(14px);
        -webkit-backdrop-filter: blur(14px);
        padding: 16px;
        padding-top: calc(max(36px, env(safe-area-inset-top, 0px)) + 12px);
        padding-bottom: calc(max(48px, env(safe-area-inset-bottom, 0px)) + 16px);
        box-sizing: border-box;
        animation: storyOverlayFadeIn 0.25s ease-out;
      }
      @keyframes storyOverlayFadeIn {
        from { opacity: 0; }
        to { opacity: 1; }
      }
      @keyframes storyCardSlideUp {
        from { opacity: 0; transform: translateY(24px) scale(0.97); }
        to { opacity: 1; transform: translateY(0) scale(1); }
      }
      .milestone-story-card {
        background: linear-gradient(180deg, #1e293b 0%, #0f172a 100%);
        border: 1px solid rgba(251, 191, 36, 0.3);
        box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.7), 0 0 30px rgba(245, 158, 11, 0.15);
        border-radius: 24px;
        width: 100%;
        max-width: 520px;
        max-height: 90vh;
        display: flex;
        flex-direction: column;
        overflow: hidden;
        animation: storyCardSlideUp 0.3s cubic-bezier(0.16, 1, 0.3, 1);
        position: relative;
        box-sizing: border-box;
      }
      .milestone-story-header {
        padding: 18px 20px 14px;
        border-bottom: 1px solid rgba(255, 255, 255, 0.08);
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
      }
      .milestone-story-badge {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        background: rgba(245, 158, 11, 0.15);
        border: 1px solid rgba(245, 158, 11, 0.4);
        color: #fcd34d;
        font-size: 11px;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.5px;
        padding: 4px 10px;
        border-radius: 9999px;
        margin-bottom: 4px;
      }
      .milestone-story-title {
        font-size: 17px;
        font-weight: 800;
        color: #f8fafc;
        line-height: 1.25;
        margin: 0;
      }
      .milestone-story-close {
        background: rgba(255, 255, 255, 0.08);
        border: none;
        color: #94a3b8;
        width: 32px;
        height: 32px;
        min-width: 32px;
        border-radius: 50%;
        font-size: 20px;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        transition: all 0.15s ease;
      }
      .milestone-story-close:hover {
        background: rgba(255, 255, 255, 0.16);
        color: #f8fafc;
      }
      .milestone-story-body {
        padding: 16px 20px;
        overflow-y: auto;
        flex: 1;
        position: relative;
        -webkit-overflow-scrolling: touch;
      }
      .story-title-banner {
        font-size: 16px;
        font-weight: 800;
        color: #fbbf24;
        margin-bottom: 14px;
        text-align: center;
        font-family: inherit;
        letter-spacing: -0.2px;
      }
      .story-text-container {
        font-size: 16px;
        line-height: 1.75;
        color: #e2e8f0;
        user-select: text;
        -webkit-user-select: text;
      }
      .story-paragraph {
        margin: 0 0 16px;
        direction: ltr;
        text-align: left;
        text-indent: 26px;
      }
      .story-translation-para {
        margin: 0 0 14px;
        text-align: start;
        text-indent: 26px;
      }
      .story-word-token {
        display: inline;
        padding: 0;
        margin: 0;
        cursor: pointer;
        transition: background-color 0.15s ease, color 0.15s ease;
        border-bottom: 1.5px dashed rgba(245, 158, 11, 0.4);
      }
      .story-word-token:hover {
        background: rgba(245, 158, 11, 0.2);
        color: #fef08a;
      }
      .story-word-token.active-token {
        background: #f59e0b !important;
        color: #0f172a !important;
        font-weight: 700;
        border-bottom-color: transparent;
      }
      .story-word-token.clicked-token {
        background: rgba(245, 158, 11, 0.25);
        color: #fde68a;
        border-bottom: 1.5px solid #f59e0b;
      }

      /* Floating Popover Tooltip positioned directly above the word */
      .story-floating-popover {
        position: absolute;
        z-index: 1000;
        display: none;
        background: #0f172a;
        border: 1.5px solid #f59e0b;
        border-radius: 14px;
        padding: 10px 14px;
        box-shadow: 0 12px 30px rgba(0, 0, 0, 0.75), 0 0 15px rgba(245, 158, 11, 0.25);
        min-width: 170px;
        max-width: 290px;
        box-sizing: border-box;
        pointer-events: auto;
        animation: storyPopoverFade 0.15s cubic-bezier(0.16, 1, 0.3, 1);
      }
      @keyframes storyPopoverFade {
        from { opacity: 0; transform: scale(0.96); }
        to { opacity: 1; transform: scale(1); }
      }
      .story-popover-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin-bottom: 4px;
      }
      .story-popover-word {
        font-size: 16.5px;
        font-weight: 800;
        color: #f8fafc;
      }
      .story-popover-transcription {
        font-size: 12.5px;
        color: #94a3b8;
        margin-left: 6px;
        font-family: monospace;
      }
      .story-popover-actions {
        display: flex;
        align-items: center;
        gap: 6px;
      }
      .popover-btn {
        background: rgba(255, 255, 255, 0.08);
        border: 1px solid rgba(255, 255, 255, 0.15);
        border-radius: 8px;
        width: 32px;
        height: 32px;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        color: #94a3b8;
        font-size: 14px;
        transition: all 0.15s ease;
      }
      .popover-btn:hover {
        background: rgba(255, 255, 255, 0.18);
        color: #f8fafc;
      }
      .popover-btn.is-favorited {
        border-color: rgba(239, 68, 68, 0.4);
        background: rgba(239, 68, 68, 0.15);
      }
      .story-popover-translation {
        font-size: 14px;
        color: #38bdf8;
        font-weight: 600;
        line-height: 1.35;
      }
      .story-popover-arrow {
        position: absolute;
        width: 10px;
        height: 10px;
        background: #0f172a;
        border-right: 1.5px solid #f59e0b;
        border-bottom: 1.5px solid #f59e0b;
        transform: rotate(45deg);
        bottom: -6px;
        left: 50%;
        margin-left: -5px;
      }
      .story-floating-popover.place-below .story-popover-arrow {
        top: -6px;
        bottom: auto;
        border-right: none;
        border-bottom: none;
        border-left: 1.5px solid #f59e0b;
        border-top: 1.5px solid #f59e0b;
      }

      /* Full translation block */
      .story-full-translation-card {
        margin-top: 18px;
        padding: 14px 16px;
        background: rgba(56, 189, 248, 0.08);
        border: 1px solid rgba(56, 189, 248, 0.25);
        border-left: 4px solid #38bdf8;
        border-radius: 14px;
        animation: storyTranslationFade 0.2s ease-out;
      }
      @keyframes storyTranslationFade {
        from { opacity: 0; transform: translateY(6px); }
        to { opacity: 1; transform: translateY(0); }
      }
      .story-full-translation-header {
        font-size: 13px;
        font-weight: 700;
        color: #7dd3fc;
        text-transform: uppercase;
        letter-spacing: 0.5px;
        margin-bottom: 10px;
      }
      .story-translation-para {
        font-size: 14.5px;
        line-height: 1.6;
        color: #cbd5e1;
        margin: 0 0 10px;
      }
      .story-translation-para:last-child {
        margin-bottom: 0;
      }

      /* Footer */
      .milestone-story-footer {
        padding: 14px 20px 18px;
        border-top: 1px solid rgba(255, 255, 255, 0.08);
        display: flex;
        flex-direction: column;
        gap: 10px;
        background: rgba(15, 23, 42, 0.7);
      }
      .story-btn-primary {
        background: linear-gradient(135deg, #10b981 0%, #059669 100%);
        border: none;
        color: #ffffff;
        font-size: 15px;
        font-weight: 700;
        padding: 13px 20px;
        border-radius: 14px;
        cursor: pointer;
        box-shadow: 0 4px 14px rgba(16, 185, 129, 0.35);
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        transition: transform 0.15s ease, box-shadow 0.15s ease;
      }
      .story-btn-primary:active {
        transform: scale(0.98);
      }
      .story-btn-translation {
        background: linear-gradient(180deg, #fb923c 0%, #ea580c 100%) !important;
        border: none !important;
        color: #ffffff !important;
        font-size: 15px !important;
        font-weight: 700 !important;
        padding: 13px 20px !important;
        min-height: 48px !important;
        border-radius: 16px !important;
        cursor: pointer !important;
        box-shadow: 0 4px 14px rgba(234, 88, 12, 0.35), inset 0 1px 1.5px rgba(255, 255, 255, 0.45) !important;
        display: flex !important;
        align-items: center !important;
        justify-content: center !important;
        gap: 8px !important;
        transition: transform 0.12s ease, box-shadow 0.12s ease, filter 0.12s ease !important;
        width: 100% !important;
      }
      .story-btn-translation:hover:not(:disabled) {
        filter: brightness(1.05) !important;
        transform: translateY(-1px) !important;
        box-shadow: 0 6px 18px rgba(234, 88, 12, 0.45) !important;
      }
      .story-btn-translation:active:not(:disabled) {
        transform: translateY(1.5px) !important;
        box-shadow: 0 2px 6px rgba(234, 88, 12, 0.25) !important;
      }

      .story-milestone-toast {
        position: fixed;
        bottom: 24px;
        left: 50%;
        transform: translateX(-50%) translateY(20px);
        background: #1e293b;
        color: #f8fafc;
        border: 1px solid #10b981;
        border-radius: 12px;
        padding: 10px 18px;
        font-size: 13.5px;
        font-weight: 600;
        box-shadow: 0 10px 25px rgba(0,0,0,0.5);
        z-index: 100001;
        opacity: 0;
        transition: all 0.25s cubic-bezier(0.16, 1, 0.3, 1);
        pointer-events: none;
      }
      .story-milestone-toast.show {
        opacity: 1;
        transform: translateX(-50%) translateY(0);
      }
    
      .story-audio-sticky-wrap {
        flex-shrink: 0;
        position: relative;
        z-index: 30;
        padding: 10px 16px 10px;
        background: linear-gradient(180deg, rgba(15, 23, 42, 0.96) 0%, rgba(15, 23, 42, 0.88) 100%);
        backdrop-filter: blur(12px);
        -webkit-backdrop-filter: blur(12px);
        border-bottom: 1px solid rgba(148, 163, 184, 0.14);
        box-shadow: 0 8px 20px rgba(0, 0, 0, 0.28);
      }
      .story-audio-player-bar {
        background: rgba(30, 41, 59, 0.85);
        border: 1px solid rgba(245, 158, 11, 0.4);
        border-radius: 16px;
        padding: 9px 13px;
        margin-bottom: 0;
        display: flex;
        align-items: center;
        gap: 12px;
        box-shadow: 0 4px 16px rgba(0, 0, 0, 0.25);
      }
      .story-audio-play-btn {
        width: 42px;
        height: 42px;
        min-width: 42px;
        border-radius: 50%;
        border: none;
        background: linear-gradient(135deg, #f59e0b, #d97706);
        color: #0f172a;
        font-size: 17px;
        font-weight: 800;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        box-shadow: 0 4px 12px rgba(245, 158, 11, 0.35);
        transition: transform 0.15s ease, filter 0.15s ease;
        padding: 0;
      }
      .story-audio-play-btn:active {
        transform: scale(0.92);
      }
      .story-audio-info {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .story-audio-title-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        font-size: 12px;
        font-weight: 600;
      }
      .story-audio-label {
        color: #f8fafc;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .story-audio-time {
        color: #94a3b8;
        font-variant-numeric: tabular-nums;
        font-size: 11.5px;
      }
      .story-audio-progress-track {
        width: 100%;
        height: 6px;
        background: rgba(255, 255, 255, 0.12);
        border-radius: 9999px;
        cursor: pointer;
        position: relative;
        overflow: hidden;
      }
      .story-audio-progress-fill {
        height: 100%;
        width: 0%;
        background: linear-gradient(90deg, #f59e0b, #fbbf24);
        border-radius: 9999px;
        transition: width 0.1s linear;
      }
      .story-paragraph {
        transition: background 0.25s ease, border-color 0.25s ease, padding 0.25s ease;
      }
      .story-paragraph.active-reading-para {
        background: rgba(245, 158, 11, 0.12);
        border-left: 3px solid #f59e0b;
        padding-left: 10px;
        border-radius: 0 8px 8px 0;
      }
      .story-para-trans-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 24px;
        height: 24px;
        min-width: 24px;
        min-height: 24px;
        padding: 0;
        margin-left: 5px;
        vertical-align: middle;
        border: 1px solid rgba(56, 189, 248, 0.25);
        border-radius: 6px;
        background: rgba(56, 189, 248, 0.1);
        font-size: 13px;
        line-height: 1;
        cursor: pointer;
        opacity: 0.75;
        transition: opacity 0.15s ease, transform 0.15s ease, background 0.15s ease, border-color 0.15s ease;
      }
      .story-para-trans-btn:hover,
      .story-para-trans-btn.is-active {
        opacity: 1;
        background: rgba(245, 158, 11, 0.22);
        border-color: rgba(245, 158, 11, 0.55);
      }
      .story-para-trans-btn:active {
        transform: scale(0.9);
      }
      .story-para-translation-box {
        margin: -6px 0 16px 0;
        padding: 10px 14px;
        background: rgba(15, 23, 42, 0.55);
        border-left: 3px solid #38bdf8;
        border-radius: 4px 10px 10px 4px;
        font-size: 14.5px;
        line-height: 1.55;
        color: #cbd5e1;
        font-style: italic;
      }
      .story-poll-section {
        margin-top: 24px;
        padding: 18px 16px;
        background: linear-gradient(180deg, rgba(30, 41, 59, 0.78) 0%, rgba(15, 23, 42, 0.88) 100%);
        border: 1.5px solid rgba(245, 158, 11, 0.38);
        border-radius: 16px;
      }
      .story-poll-heading {
        margin: 0 0 8px;
        font-size: 13px;
        font-weight: 800;
        text-transform: uppercase;
        letter-spacing: 0.5px;
        color: #fbbf24;
      }
      .story-poll-question {
        margin: 0 0 14px;
        font-size: 16px;
        font-weight: 700;
        line-height: 1.45;
        color: #f8fafc;
      }
      .story-poll-options {
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      .story-poll-option-btn {
        width: 100%;
        text-align: start;
        padding: 12px 14px;
        border-radius: 12px;
        border: 1.5px solid rgba(148, 163, 184, 0.28);
        background: rgba(15, 23, 42, 0.65);
        color: #e2e8f0;
        font-size: 14.5px;
        line-height: 1.45;
        cursor: pointer;
        display: flex;
        align-items: flex-start;
        gap: 10px;
        transition: border-color 0.15s ease, background 0.15s ease, transform 0.12s ease;
      }
      .story-poll-option-btn:hover {
        border-color: rgba(245, 158, 11, 0.7);
        background: rgba(245, 158, 11, 0.1);
      }
      .story-poll-option-btn.is-current {
        border-color: #fbbf24;
        background: rgba(245, 158, 11, 0.14);
      }
      .story-poll-option-btn:active {
        transform: scale(0.99);
      }
      .story-poll-num {
        flex-shrink: 0;
        width: 24px;
        height: 24px;
        border-radius: 50%;
        background: rgba(245, 158, 11, 0.2);
        color: #fbbf24;
        font-size: 12.5px;
        font-weight: 800;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        margin-top: 1px;
      }
      .story-poll-bars {
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      .story-poll-bar-card {
        position: relative;
        overflow: hidden;
        padding: 10px 12px;
        border-radius: 12px;
        border: 1.5px solid rgba(148, 163, 184, 0.24);
        background: rgba(15, 23, 42, 0.6);
        cursor: pointer;
        transition: border-color 0.15s ease, background 0.15s ease;
      }
      .story-poll-bar-card:hover {
        border-color: rgba(245, 158, 11, 0.55);
      }
      .story-poll-bar-card.is-selected {
        border-color: #fbbf24;
        box-shadow: 0 0 0 1px rgba(251, 191, 36, 0.25);
      }
      .story-poll-bar-fill {
        position: absolute;
        inset: 0 auto 0 0;
        background: rgba(56, 189, 248, 0.14);
        transition: width 0.45s cubic-bezier(0.16, 1, 0.3, 1);
        pointer-events: none;
      }
      [dir="rtl"] .story-poll-bar-fill {
        inset: 0 0 0 auto;
      }
      .story-poll-bar-card.is-selected .story-poll-bar-fill {
        background: rgba(245, 158, 11, 0.22);
      }
      .story-poll-bar-row {
        position: relative;
        z-index: 1;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
      }
      .story-poll-bar-label {
        font-size: 13.5px;
        font-weight: 600;
        line-height: 1.35;
        color: #e2e8f0;
      }
      .story-poll-bar-pct {
        flex-shrink: 0;
        font-size: 15px;
        font-weight: 900;
        font-variant-numeric: tabular-nums;
        color: #38bdf8;
      }
      .story-poll-bar-card.is-selected .story-poll-bar-pct {
        color: #fbbf24;
      }
      .story-poll-response {
        margin-top: 16px;
        padding: 14px 14px;
        border-radius: 12px;
        background: rgba(15, 23, 42, 0.72);
        border-left: 3px solid #22c55e;
      }
      [dir="rtl"] .story-poll-response {
        border-left: none;
        border-right: 3px solid #22c55e;
      }
      .story-poll-response-title {
        margin: 0 0 8px;
        font-size: 15px;
        font-weight: 800;
        color: #86efac;
      }
      .story-poll-response-body {
        margin: 0;
        font-size: 14.5px;
        line-height: 1.58;
        color: #e2e8f0;
      }
      .story-poll-actions {
        margin-top: 14px;
        display: flex;
        justify-content: flex-end;
      }
      .story-poll-change-btn {
        background: rgba(245, 158, 11, 0.12);
        border: 1px solid rgba(245, 158, 11, 0.42);
        color: #fcd34d;
        font-size: 13.5px;
        font-weight: 700;
        padding: 8px 14px;
        border-radius: 10px;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        gap: 6px;
        transition: background 0.15s ease, border-color 0.15s ease, transform 0.12s ease;
      }
      .story-poll-change-btn:hover {
        background: rgba(245, 158, 11, 0.22);
        border-color: rgba(251, 191, 36, 0.75);
      }
      .story-poll-change-btn:active {
        transform: scale(0.98);
      }
    </style>

    <div class="milestone-story-card" role="dialog" aria-modal="true">
      <div class="milestone-story-header">
        <h2 class="milestone-story-title">${headerTitleHtml}</h2>
        <button class="milestone-story-close" id="story-close-btn" aria-label="Close">&times;</button>
      </div>

      ${story.audioUrl ? `
        <div class="story-audio-sticky-wrap">
          <div class="story-audio-player-bar" id="story-audio-player-bar">
            <button type="button" class="story-audio-play-btn" id="story-audio-play-btn" aria-label="Play/Pause">
              <span id="story-audio-play-icon">▶</span>
            </button>
            <div class="story-audio-info">
              <div class="story-audio-title-row">
                <span class="story-audio-label" id="story-audio-label">🎧 ${escapeHtml(strings.audioNarrator || 'Слушать')}</span>
                <span class="story-audio-time" id="story-audio-time">0:00 / ${Math.floor((story.audioDuration || 391) / 60)}:${String(Math.floor((story.audioDuration || 391) % 60)).padStart(2, '0')}</span>
              </div>
              <div class="story-audio-progress-track" id="story-audio-progress-track">
                <div class="story-audio-progress-fill" id="story-audio-progress-fill"></div>
              </div>
            </div>
          </div>
        </div>
      ` : ''}

      <div class="milestone-story-body" id="story-modal-body">

        <!-- Floating Popover over the tapped word -->
        <div class="story-floating-popover" id="story-popover">
          <div class="story-popover-top">
            <div style="display: flex; align-items: baseline;">
              <span class="story-popover-word" id="popover-word-text"></span>
              <span class="story-popover-transcription" id="popover-transcription-text"></span>
            </div>
            <div class="story-popover-actions">
              <button class="popover-btn" id="popover-audio-btn" title="Speak" aria-label="Audio">🔊</button>
              <button class="popover-btn" id="popover-heart-btn" title="Add to favorites" aria-label="Favorite">
                <svg id="popover-heart-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" stroke-width="2">
                  <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>
                </svg>
              </button>
            </div>
          </div>
          <div class="story-popover-translation" id="popover-translation-text"></div>
          <div class="story-popover-arrow" id="popover-arrow"></div>
        </div>

        ${story.coverImage ? `
          <div class="story-cover-wrapper" style="margin-bottom: 20px; text-align: center;">
            <img src="${story.coverImage}" alt="${escapeHtml(storyTitle)}" class="story-cover-image" style="width: auto; max-width: 100%; max-height: 270px; object-fit: contain; border-radius: 16px; box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45); display: inline-block; margin: 0 auto;" />
          </div>
        ` : ''}
        <div class="story-text-container" id="story-tokens-wrapper">
          ${paragraphsHtml}
        </div>
        ${story.poll ? `<div class="story-poll-section" id="story-poll-section" dir="${isRtlLocale(String(lang || 'ru').toLowerCase().split(/[-_]/)[0]) ? 'rtl' : 'ltr'}"></div>` : ''}

        <!-- Full translation block toggled by button -->
        <div class="story-full-translation-card" id="story-full-translation" style="display: none;">
          <div class="story-full-translation-header">🌐 ${strings.translationTitle || 'Полный перевод'}</div>
          ${translationParagraphsHtml}
        </div>
      </div>

      ${!story.hideFullTranslation && translationParagraphs.length > 0 ? `
      <div class="milestone-story-footer">
        <button class="story-btn-translation btn-orange" id="story-toggle-translation-btn">
          🎬 <span id="story-translation-btn-label">${strings.btnShowTranslation}</span>
        </button>
      </div>
      ` : ''}
    </div>
  `;

  document.body.appendChild(overlay);

  // Element handles
  const closeBtn = overlay.querySelector('#story-close-btn');
    const toggleTranslationBtn = overlay.querySelector('#story-toggle-translation-btn');
  const translationBtnLabel = overlay.querySelector('#story-translation-btn-label');
  const translationBlock = overlay.querySelector('#story-full-translation');
  const storyBody = overlay.querySelector('#story-modal-body');
  const popover = overlay.querySelector('#story-popover');
  const popoverWord = overlay.querySelector('#popover-word-text');
  const popoverTrans = overlay.querySelector('#popover-transcription-text');
  const popoverMeaning = overlay.querySelector('#popover-translation-text');
  const popoverAudio = overlay.querySelector('#popover-audio-btn');
  const popoverHeart = overlay.querySelector('#popover-heart-btn');
  const popoverHeartIcon = overlay.querySelector('#popover-heart-icon');

  let activeTokenEl = null;
  let activeResolvedWord = null;
  let isTranslationShown = false;
  let isTranslationUnlocked = false;

  function updateHeartVisual(isFav) {
    if (isFav) {
      popoverHeart.classList.add('is-favorited');
      popoverHeartIcon.setAttribute('fill', '#ef4444');
      popoverHeartIcon.setAttribute('stroke', '#ef4444');
    } else {
      popoverHeart.classList.remove('is-favorited');
      popoverHeartIcon.setAttribute('fill', 'none');
      popoverHeartIcon.setAttribute('stroke', '#94a3b8');
    }
  }

  function positionPopoverAboveToken(tokenEl) {
    const bodyRect = storyBody.getBoundingClientRect();
    const tokenRect = tokenEl.getBoundingClientRect();

    popover.style.display = 'block';
    popover.classList.remove('place-below');

    const popWidth = popover.offsetWidth || 200;
    const popHeight = popover.offsetHeight || 65;

    // Token coordinates relative to storyBody taking scroll into account
    const tokenTop = tokenRect.top - bodyRect.top + storyBody.scrollTop;
    const tokenLeft = tokenRect.left - bodyRect.left;
    const tokenCenter = tokenLeft + (tokenRect.width / 2);

    let leftPos = tokenCenter - (popWidth / 2);
    const minLeft = 10;
    const maxLeft = bodyRect.width - popWidth - 10;
    leftPos = Math.max(minLeft, Math.min(maxLeft, leftPos));

    let topPos = tokenTop - popHeight - 8;
    let placeBelow = false;

    // If near the top, show below the word
    if (topPos < storyBody.scrollTop + 4) {
      topPos = tokenTop + tokenRect.height + 8;
      placeBelow = true;
    }

    if (placeBelow) {
      popover.classList.add('place-below');
    }

    popover.style.top = `${topPos}px`;
    popover.style.left = `${leftPos}px`;

    // Position arrow directly over the token center
    const arrowEl = popover.querySelector('#popover-arrow');
    if (arrowEl) {
      const arrowLeft = Math.max(14, Math.min(popWidth - 14, tokenCenter - leftPos));
      arrowEl.style.left = `${arrowLeft}px`;
    }
  }

  function tokenizeEnglishSegment(text, pIdxBase = 900) {
    const normalizedP = String(text || '').replace(/[\u2018\u2019\u02BC\u02BB]/g, "'");
    const tokens = normalizedP.match(/[a-zA-Z'-]+|[^a-zA-Z'-]+/g) || [normalizedP];
    return tokens.map((token, tIdx) => {
      if (!/[a-zA-Z]/.test(token)) {
        return `<span class="story-punct">${escapeHtml(token)}</span>`;
      }
      return `<span class="story-word-token" data-word="${escapeHtml(token)}" data-pidx="${pIdxBase}" data-tidx="${tIdx}">${escapeHtml(token)}</span>`;
    }).join('');
  }

  // Token click binding: clicking toggles highlight
  function bindStoryWordTokens(rootEl) {
    if (!rootEl) return;
    rootEl.querySelectorAll('.story-word-token').forEach(tokenEl => {
      if (tokenEl.dataset.wordBound === '1') return;
      tokenEl.dataset.wordBound = '1';
      tokenEl.addEventListener('click', async (e) => {
      e.stopPropagation();
      const rawText = tokenEl.getAttribute('data-word') || tokenEl.textContent;
      const map = (dictMap && dictMap.size > 0) ? dictMap : await dictPromise;
      const resolved = resolveWord(rawText, map, lang);
      if (!resolved) return;

      // Toggle clicked highlight state
      if (tokenEl.classList.contains('clicked-token')) {
        tokenEl.classList.remove('clicked-token');
        clickedWords.delete(resolved.word);
      } else {
        tokenEl.classList.add('clicked-token');
        clickedWords.add(resolved.word);
      }

      // Active token state
      if (activeTokenEl) activeTokenEl.classList.remove('active-token');
      tokenEl.classList.add('active-token');
      activeTokenEl = tokenEl;
      activeResolvedWord = resolved;

      // Update Popover content
      popoverWord.textContent = resolved.word;
      popoverTrans.textContent = resolved.transcription ? `/${resolved.transcription.replace(/^\/|\/$/g, '')}/` : '';
      popoverMeaning.textContent = resolved.translation || resolved.word;

      // Favorite button: check actual user favorites
      if (resolved.id) {
        popoverHeart.style.display = 'flex';
        const isFav = favSet.has(String(resolved.id));
        updateHeartVisual(isFav);
      } else {
        // Grammatical function words without dictionary IDs
        popoverHeart.style.display = 'none';
      }

      // Position popover floating over the word
      positionPopoverAboveToken(tokenEl);

      if (typeof window !== 'undefined' && window.trackEvent) {
        window.trackEvent('story_word_click', {
          milestone: currentMilestone,
          story_id: storySlug,
          word: resolved.word,
          from_dict: Boolean(resolved.isFromDict),
        });
      }

      // Speak word audio
      speakWord(resolved.word, resolved.id);
    });
  });
  }

  bindStoryWordTokens(overlay);

  // Interactive Localized Poll (percentages only, persisted locally + aggregated in Firestore, answer changeable)
  const pollContainer = overlay.querySelector('#story-poll-section');
  if (story.poll && pollContainer) {
    const pollDef = getStoryPollStrings(story.poll.id, lang, story.poll);
    const pollVoteKey = `myduo_story_poll_${pollDef.id}`;
    const pollServerVoteKey = `myduo_story_poll_srv_${pollDef.id}`;
    const pollCacheKey = `myduo_story_poll_cache_${pollDef.id}`;
    let pollMode = 'options';

    const readIntOption = (storageKey) => {
      try {
        const raw = localStorage.getItem(storageKey);
        if (raw === null || raw === '') return null;
        const n = Number(raw);
        return Number.isInteger(n) && n >= 0 && n < pollDef.options.length ? n : null;
      } catch (_) {
        return null;
      }
    };

    const readSavedVote = () => readIntOption(pollVoteKey);
    const readServerVote = () => readIntOption(pollServerVoteKey);

    const readCachedCounts = (fallbackChoice = null) => {
      try {
        const raw = localStorage.getItem(pollCacheKey);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object') {
            return {
              opt_0: Math.max(0, Number(parsed.opt_0) || 0),
              opt_1: Math.max(0, Number(parsed.opt_1) || 0),
              opt_2: Math.max(0, Number(parsed.opt_2) || 0),
              opt_3: Math.max(0, Number(parsed.opt_3) || 0),
            };
          }
        }
      } catch (_) {}
      const init = { opt_0: 0, opt_1: 0, opt_2: 0, opt_3: 0 };
      if (fallbackChoice !== null && fallbackChoice >= 0 && fallbackChoice <= 3) {
        init[`opt_${fallbackChoice}`] = 1;
      }
      return init;
    };

    const handleSelectPollOption = async (chosenIdx) => {
      if (!Number.isInteger(chosenIdx) || chosenIdx < 0 || chosenIdx >= pollDef.options.length) return;
      const prevVote = readSavedVote();
      if (prevVote === chosenIdx) {
        renderPollResults(chosenIdx, readCachedCounts(chosenIdx));
        return;
      }

      try { localStorage.setItem(pollVoteKey, String(chosenIdx)); } catch (_) {}

      const prevCounts = readCachedCounts(prevVote);
      const updatedCounts = adjustPollCountsForVoteChange(prevCounts, prevVote, chosenIdx);
      try { localStorage.setItem(pollCacheKey, JSON.stringify(updatedCounts)); } catch (_) {}
      renderPollResults(chosenIdx, updatedCounts);

      if (typeof window !== 'undefined' && window.trackEvent) {
        window.trackEvent('story_poll_vote', {
          milestone: currentMilestone,
          story_id: storySlug,
          poll_id: pollDef.id,
          option_idx: chosenIdx,
          previous_option_idx: prevVote,
          changed: prevVote !== null,
        });
      }

      const srvVote = readServerVote();
      if (srvVote === null) {
        const serverCounts = await submitStoryPollVoteFirestore(pollDef.id, chosenIdx);
        if (serverCounts) {
          try { localStorage.setItem(pollServerVoteKey, String(chosenIdx)); } catch (_) {}
          const latestVote = readSavedVote() ?? chosenIdx;
          const effectiveCounts = adjustPollCountsForVoteChange(serverCounts, chosenIdx, latestVote);
          try { localStorage.setItem(pollCacheKey, JSON.stringify(effectiveCounts)); } catch (_) {}
          if (pollMode === 'results' && document.body.contains(pollContainer)) {
            renderPollResults(latestVote, effectiveCounts);
          }
        }
      }
    };

    const renderPollResults = (selectedIdx, countsObj) => {
      pollMode = 'results';
      const countsArr = [
        countsObj?.opt_0 || 0,
        countsObj?.opt_1 || 0,
        countsObj?.opt_2 || 0,
        countsObj?.opt_3 || 0,
      ];
      const pcts = computePollPercentages(countsArr);
      const chosenOpt = pollDef.options[selectedIdx] || pollDef.options[0];
      const changeLabel = pollDef.changeAnswerBtn || '↺ Изменить ответ';
      pollContainer.innerHTML = `
        <div class="story-poll-heading">${escapeHtml(pollDef.heading || '📊 Reader Poll')}</div>
        <div class="story-poll-question">${escapeHtml(pollDef.question)}</div>
        <div class="story-poll-bars">
          ${pollDef.options.map((opt, idx) => {
            const pct = pcts[idx] ?? 0;
            const isSel = idx === selectedIdx;
            return `
              <div class="story-poll-bar-card ${isSel ? 'is-selected' : ''}" data-poll-bar="${idx}" role="button" tabindex="0">
                <div class="story-poll-bar-fill" style="width: ${pct}%;"></div>
                <div class="story-poll-bar-row">
                  <span class="story-poll-bar-label">${isSel ? '✓ ' : ''}${escapeHtml(opt.shortLabel || opt.text)}</span>
                  <span class="story-poll-bar-pct">${pct}%</span>
                </div>
              </div>
            `;
          }).join('')}
        </div>
        <div class="story-poll-response">
          <h4 class="story-poll-response-title">${escapeHtml(chosenOpt.responseTitle)}</h4>
          <p class="story-poll-response-body">${escapeHtml(chosenOpt.responseBody)}</p>
        </div>
        <div class="story-poll-actions">
          <button type="button" class="story-poll-change-btn" id="story-poll-change-btn">${escapeHtml(changeLabel)}</button>
        </div>
      `;

      const changeBtn = pollContainer.querySelector('#story-poll-change-btn');
      if (changeBtn) {
        changeBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          renderPollVoteOptions(selectedIdx);
        });
      }

      pollContainer.querySelectorAll('[data-poll-bar]').forEach((barEl) => {
        const activateBar = (e) => {
          e.stopPropagation();
          const barIdx = Number(barEl.getAttribute('data-poll-bar'));
          if (Number.isInteger(barIdx) && barIdx !== selectedIdx) {
            handleSelectPollOption(barIdx);
          }
        };
        barEl.addEventListener('click', activateBar);
        barEl.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            activateBar(e);
          }
        });
      });
    };

    const renderPollVoteOptions = (currentSelectedIdx = null) => {
      pollMode = 'options';
      pollContainer.innerHTML = `
        <div class="story-poll-heading">${escapeHtml(pollDef.heading || '📊 Reader Poll')}</div>
        <div class="story-poll-question">${escapeHtml(pollDef.question)}</div>
        <div class="story-poll-options">
          ${pollDef.options.map((opt, idx) => {
            const isCur = idx === currentSelectedIdx;
            return `
              <button type="button" class="story-poll-option-btn ${isCur ? 'is-current' : ''}" data-poll-opt="${idx}">
                <span class="story-poll-num">${isCur ? '✓' : idx + 1}</span>
                <span>${escapeHtml(opt.text)}</span>
              </button>
            `;
          }).join('')}
        </div>
      `;
      pollContainer.querySelectorAll('[data-poll-opt]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const chosenIdx = Number(btn.getAttribute('data-poll-opt'));
          handleSelectPollOption(chosenIdx);
        });
      });
    };

    const savedVote = readSavedVote();
    if (savedVote !== null) {
      if (readServerVote() === null) {
        try { localStorage.setItem(pollServerVoteKey, String(savedVote)); } catch (_) {}
      }
      renderPollResults(savedVote, readCachedCounts(savedVote));
      getStoryPollCountsFirestore(pollDef.id).then((liveCounts) => {
        if (liveCounts && document.body.contains(pollContainer)) {
          const latestVote = readSavedVote();
          const srvVote = readServerVote();
          const effectiveCounts = (srvVote !== null && latestVote !== null)
            ? adjustPollCountsForVoteChange(liveCounts, srvVote, latestVote)
            : liveCounts;
          try { localStorage.setItem(pollCacheKey, JSON.stringify(effectiveCounts)); } catch (_) {}
          if (pollMode === 'results' && latestVote !== null) {
            renderPollResults(latestVote, effectiveCounts);
          }
        }
      }).catch(() => {});
    } else {
      renderPollVoteOptions(null);
    }
  }

  // Audio button in popover
  if (popoverAudio) popoverAudio.addEventListener('click', (e) => {
    e.stopPropagation();
    if (activeResolvedWord) {
      speakWord(activeResolvedWord.word, activeResolvedWord.id);
    }
  });

  // Heart button in popover
  if (popoverHeart) popoverHeart.addEventListener('click', async (e) => {
    e.stopPropagation();
    if (!activeResolvedWord || !activeResolvedWord.id) return;
    const wId = String(activeResolvedWord.id);
    const wasFav = favSet.has(wId);
    const newFav = !wasFav;
    try {
      await toggleFavoriteApi(wId, newFav);
      if (typeof window !== 'undefined' && window.trackEvent) {
        window.trackEvent('story_word_favorite', {
          milestone: currentMilestone,
          story_id: storySlug,
          word: activeResolvedWord.word,
          word_id: wId,
          active: newFav,
        });
      }
      if (newFav) {
        favSet.add(wId);
        updateHeartVisual(true);
        showStoryToast(strings.favAdded);
      } else {
        favSet.delete(wId);
        updateHeartVisual(false);
        showStoryToast(strings.favRemoved);
      }
    } catch (err) {
      console.warn('Favorite toggle error:', err);
    }
  });

  // Full translation toggle button with Rewarded Video Ad trigger
  if (toggleTranslationBtn) toggleTranslationBtn.addEventListener('click', async () => {
    if (!isTranslationUnlocked) {
      toggleTranslationBtn.disabled = true;
      toggleTranslationBtn.style.opacity = '0.7';
      const origHtml = toggleTranslationBtn.innerHTML;
      toggleTranslationBtn.innerHTML = `<span>⏳ ${t('ad_loading') || 'Загрузка'}</span>`;
      try {
        const adResult = await AdService.showStoryTranslationRewardedAd(storyTitleText);
        if (adResult && (adResult.success || adResult.rewardEarned)) {
          isTranslationUnlocked = true;
        } else {
          showStoryToast('📺 Посмотрите видео до конца, чтобы открыть перевод');
          toggleTranslationBtn.disabled = false;
          toggleTranslationBtn.style.opacity = '1';
          toggleTranslationBtn.innerHTML = origHtml;
          return;
        }
      } catch (adErr) {
        console.warn('Ad playback fallback:', adErr);
        isTranslationUnlocked = true;
      } finally {
        toggleTranslationBtn.disabled = false;
        toggleTranslationBtn.style.opacity = '1';
        toggleTranslationBtn.innerHTML = origHtml;
      }
    }

    isTranslationShown = !isTranslationShown;
    if (isTranslationShown) {
      if (typeof window !== 'undefined' && window.trackEvent) {
        window.trackEvent('story_full_translation_shown', {
          milestone: currentMilestone,
          story_id: storySlug,
        });
      }
      translationBlock.style.display = 'block';
      translationBtnLabel.textContent = strings.btnHideTranslation;
      // Scroll to translation smoothly
      setTimeout(() => {
        translationBlock.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 50);
    } else {
      translationBlock.style.display = 'none';
      translationBtnLabel.textContent = strings.btnShowTranslation;
    }
  });

  // Per-paragraph 🌐 translation toggle buttons
  overlay.querySelectorAll('.story-para-trans-btn').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const pIdx = btn.getAttribute('data-pidx');
      const box = overlay.querySelector(`#story-para-trans-${pIdx}`);
      if (!box) return;
      const isVisible = box.style.display !== 'none';
      if (isVisible) {
        box.style.display = 'none';
        btn.classList.remove('is-active');
      } else {
        box.style.display = 'block';
        btn.classList.add('is-active');
        if (typeof window !== 'undefined' && window.trackEvent) {
          window.trackEvent('story_paragraph_translate', {
            milestone: currentMilestone,
            story_id: storySlug,
            paragraph_index: Number(pIdx),
          });
        }
      }
    });
  });

  // Audio Player Controller for stories with narration
  let storyAudio = null;
  let isStoryAudioPlaying = false;
  let storyAudioUrlObject = null;

  const playBtn = overlay.querySelector('#story-audio-play-btn');
  const playIcon = overlay.querySelector('#story-audio-play-icon');
  const audioTime = overlay.querySelector('#story-audio-time');
  const progressFill = overlay.querySelector('#story-audio-progress-fill');
  const progressTrack = overlay.querySelector('#story-audio-progress-track');
  const audioLabel = overlay.querySelector('#story-audio-label');

  function formatTime(sec) {
    if (!Number.isFinite(sec)) return '0:00';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${String(s).padStart(2, '0')}`;
  }

  function updateActiveParagraph(currentTime) {
    if (!story.paragraphTimings || !Array.isArray(story.paragraphTimings)) return;
    const pElements = overlay.querySelectorAll('.story-paragraph');
    story.paragraphTimings.forEach(t => {
      const pEl = pElements[t.pIndex];
      if (!pEl) return;
      if (currentTime >= t.start && currentTime < t.end) {
        if (!pEl.classList.contains('active-reading-para')) {
          overlay.querySelectorAll('.story-paragraph.active-reading-para').forEach(el => el.classList.remove('active-reading-para'));
          pEl.classList.add('active-reading-para');
          const bodyRect = storyBody.getBoundingClientRect();
          const pRect = pEl.getBoundingClientRect();
          if (pRect.top < bodyRect.top + 60 || pRect.bottom > bodyRect.bottom - 40) {
            pEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          }
        }
      }
    });
  }

  async function resolveAudioSource() {
    const cacheName = 'myduo_story_audio_v1';
    const localPath = story.audioUrl;
    const candidates = [
      localPath,
      ...(story.remoteAudioUrls || [])
    ];

    if ('caches' in window) {
      try {
        const cache = await caches.open(cacheName);
        const cached = await cache.match(localPath);
        if (cached) {
          const blob = await cached.blob();
          storyAudioUrlObject = URL.createObjectURL(blob);
          return storyAudioUrlObject;
        }
      } catch (_) {}
    }

    for (const url of candidates) {
      try {
        const res = await fetch(url, { method: 'GET' });
        if (res.ok) {
          const blob = await res.blob();
          const ct = (res.headers?.get?.('content-type') || blob.type || '').toLowerCase();
          if (blob.size > 1000 && !ct.includes('text/html')) {
            if ('caches' in window) {
              try {
                const cache = await caches.open(cacheName);
                await cache.put(localPath, new Response(blob.slice(0), {
                  headers: { 'Content-Type': 'audio/mpeg' }
                }));
              } catch (_) {}
            }
            storyAudioUrlObject = URL.createObjectURL(blob);
            return storyAudioUrlObject;
          }
        }
      } catch (_) {}
    }

    return story.remoteAudioUrls?.[0] || localPath;
  }

  if (playBtn && story.audioUrl) {
    playBtn.addEventListener('click', async (e) => {
      e.stopPropagation();
      if (!storyAudio) {
        playBtn.disabled = true;
        if (playIcon) playIcon.textContent = '⏳';
        if (audioLabel) audioLabel.textContent = strings.audioLoading || 'Загрузка аудио...';

        try {
          const src = await resolveAudioSource();
          storyAudio = new Audio(src);

          storyAudio.addEventListener('timeupdate', () => {
            const cur = storyAudio.currentTime || 0;
            const dur = storyAudio.duration || story.audioDuration || 391;
            const pct = Math.min(100, Math.max(0, (cur / dur) * 100));
            if (progressFill) progressFill.style.width = `${pct}%`;
            if (audioTime) audioTime.textContent = `${formatTime(cur)} / ${formatTime(dur)}`;
            updateActiveParagraph(cur);
          });

          storyAudio.addEventListener('ended', () => {
            isStoryAudioPlaying = false;
            if (playIcon) playIcon.textContent = '▶';
            if (progressFill) progressFill.style.width = '0%';
            overlay.querySelectorAll('.story-paragraph.active-reading-para').forEach(el => el.classList.remove('active-reading-para'));
            if (typeof window !== 'undefined' && window.trackEvent) {
              window.trackEvent('story_audio_completed', {
                milestone: currentMilestone,
                story_id: storySlug,
                title: storyData.title || '',
              });
            }
          });

          storyAudio.addEventListener('error', () => {
            isStoryAudioPlaying = false;
            playBtn.disabled = false;
            if (playIcon) playIcon.textContent = '▶';
            if (audioLabel) audioLabel.textContent = `🎧 ${strings.audioNarrator || 'Слушать'}`;
          });

          await storyAudio.play();
          isStoryAudioPlaying = true;
          playBtn.disabled = false;
          if (playIcon) playIcon.textContent = '⏸';
          if (audioLabel) audioLabel.textContent = `🎧 ${strings.audioNarrator || 'Слушать'}`;
          if (typeof window !== 'undefined' && window.trackEvent) {
            window.trackEvent('story_audio_play', {
              milestone: currentMilestone,
              story_id: storySlug,
              title: storyData.title || '',
            });
          }
        } catch (err) {
          storyAudio = null;
          isStoryAudioPlaying = false;
          playBtn.disabled = false;
          if (playIcon) playIcon.textContent = '▶';
          if (audioLabel) audioLabel.textContent = `🎧 ${strings.audioNarrator || 'Слушать'}`;
        }
        return;
      }

      if (isStoryAudioPlaying) {
        storyAudio.pause();
        isStoryAudioPlaying = false;
        if (playIcon) playIcon.textContent = '▶';
        if (typeof window !== 'undefined' && window.trackEvent) {
          window.trackEvent('story_audio_pause', {
            milestone: currentMilestone,
            story_id: storySlug,
            current_time: Math.round(storyAudio.currentTime || 0),
          });
        }
      } else {
        storyAudio.play();
        isStoryAudioPlaying = true;
        if (playIcon) playIcon.textContent = '⏸';
        if (typeof window !== 'undefined' && window.trackEvent) {
          window.trackEvent('story_audio_resume', {
            milestone: currentMilestone,
            story_id: storySlug,
            current_time: Math.round(storyAudio.currentTime || 0),
          });
        }
      }
    });

    if (progressTrack) {
      progressTrack.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!storyAudio || !storyAudio.duration) return;
        const rect = progressTrack.getBoundingClientRect();
        const clickX = e.clientX - rect.left;
        const pct = Math.max(0, Math.min(1, clickX / rect.width));
        storyAudio.currentTime = pct * storyAudio.duration;
      });
    }
  }

  function stopStoryAudio() {
    if (storyAudio) {
      try {
        storyAudio.pause();
        storyAudio.currentTime = 0;
      } catch (_) {}
      storyAudio = null;
    }
    if (storyAudioUrlObject) {
      try { URL.revokeObjectURL(storyAudioUrlObject); } catch (_) {}
      storyAudioUrlObject = null;
    }
  }

  // Click outside word popover to dismiss it
  overlay.querySelector(".milestone-story-card")?.addEventListener('click', (e) => {
    if (!e.target.closest('.story-word-token') && !e.target.closest('#story-popover')) {
      popover.style.display = 'none';
      if (activeTokenEl) {
        activeTokenEl.classList.remove('active-token');
        activeTokenEl = null;
      }
    }
  });

  function closeModal() {
    stopStoryAudio();
    overlay.remove();
    if (currentMilestone >= 50 && getUserStudyDaysCount() >= 3) {
      try {
        checkAndPromptReviewFunnel('milestone', { milestone: currentMilestone });
      } catch (e) {}
    }
  }

  // Close X
  if (closeBtn) closeBtn.addEventListener("click", closeModal);

  // Click background overlay
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) closeModal();
  });

  // Mark story as viewed & completed on modal open
  localStorage.setItem(`myduo_milestone_story_${currentMilestone}_shown`, 'true');
  localStorage.setItem(`myduo_milestone_story_${currentMilestone}_completed`, 'true');

  // Android hardware Back Button handler
  const handleAndroidBack = (e) => {
    if (e.key === 'Escape') {
      closeModal();
      window.removeEventListener('keydown', handleAndroidBack);
    }
  };
  window.addEventListener('keydown', handleAndroidBack);
}
