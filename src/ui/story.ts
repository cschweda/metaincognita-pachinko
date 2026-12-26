/** The Story dialog's text. The long version is docs/appendix-a-history.md. */
export const MACHINE_STORY = [
  {
    title: 'Two machines in one',
    text: 'A digipachi is an old game with a new one behind the glass. The balls and pins are real physics. The jackpot is a lottery: a ball in the red torii gate draws a number, and that number has already won or lost before the first digit turns.',
  },
  {
    title: 'What the pins decide',
    text: 'How often you reach the gate, and so how many draws you get for your money. They never touch the odds of a draw, which stay at 1 in 319 until a fever makes them 1 in 32.',
  },
] as const;

export const TIMELINE = [
  { when: '1920s', title: 'A children’s toy', text: 'The Western game of bagatelle arrives in Japan and is sold for children as korinto gēmu, the Corinth game.' },
  { when: 'About 1930', title: 'Nagoya', text: 'The first machines for adults: a spring plunger, an upright board of brass pins, and pockets that pay out balls.' },
  { when: '1942 to 1946', title: 'Banned', text: 'Pachinko is judged non-essential in wartime. The parlors close and the machines are destroyed.' },
  { when: '1950s', title: 'The Masamura gauge', text: 'A nail technician named Masamura works out the offset grid of pins that boards still follow, this one included. Parlors spread across a rebuilding country, many of them run by Korean families shut out of other work.' },
  { when: '1980s', title: 'The number behind the pins', text: 'Digital displays bring an electronic lottery. The pins stay, but they no longer decide who wins. Fever mode follows, when one jackpot makes the next more likely.' },
  { when: 'Today', title: 'Fewer parlors, same edge', text: 'Under 8,000 parlors are left of about 18,000. A ball still costs ¥4 and is bought back for about ¥2.50.' },
] as const;

export const ABOUT_THE_PICTURES = 'The pictures were drawn for this game in the manner of nineteenth-century woodblock prints: flat colors, a dark key line, and skies shaded from one ink into another, as in Hokusai’s views of Mount Fuji and Hiroshige’s evenings. When a fever starts, the mountain turns red.';
