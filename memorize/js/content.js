/*
 * content.js - canonical texts for Memorize, Version 1.
 *
 * The wording was copied by script from the source pages, not typed from memory.
 * The tests in tests.js pin a fingerprint of each full text, so any change to
 * wording, punctuation, or line breaks shows up as a failed test.
 * Paul Revere's Ride: Academy of American Poets (poets.org), 130 lines, 14 stanzas.
 * Gettysburg Address: Bliss copy, as transcribed by Abraham Lincoln Online, checked
 * against the Wikisource transcription and the manuscript image (see README.md).
 *
 * Rules: IDs never change once released. If wording or segmentation changes,
 * increase contentVersion for that work.
 */
(function (MA) {
  'use strict';

  var WORKS = [
    {
      id: 'paul-reveres-ride',
      contentVersion: 1,
      title: "Paul Revere’s Ride",
      author: 'Henry Wadsworth Longfellow',
      edition: "Standard text published by the Academy of American Poets",
      sourceName: "Academy of American Poets, Poets.org, “Paul Revere’s Ride” (public domain)",
      sourceUrl: 'https://poets.org/poem/paul-reveres-ride',
      type: 'poem',
      unitName: 'line',
      sections: [
        {
          id: "introduction",
          title: "Introduction",
          startsStanza: true,
          segments: [
            { id: 'line-001', text: "Listen, my children, and you shall hear" },
            { id: 'line-002', text: "Of the midnight ride of Paul Revere," },
            { id: 'line-003', text: "On the eighteenth of April, in Seventy-Five:" },
            { id: 'line-004', text: "Hardly a man is now alive" },
            { id: 'line-005', text: "Who remembers that famous day and year." }
          ]
        },
        {
          id: "lantern-signal",
          title: "The lantern signal",
          startsStanza: true,
          segments: [
            { id: 'line-006', text: "He said to his friend, “If the British march" },
            { id: 'line-007', text: "By land or sea from the town to-night," },
            { id: 'line-008', text: "Hang a lantern aloft in the belfry-arch" },
            { id: 'line-009', text: "Of the North-Church-tower, as a signal-light,—" },
            { id: 'line-010', text: "One if by land, and two if by sea;" },
            { id: 'line-011', text: "And I on the opposite shore will be," },
            { id: 'line-012', text: "Ready to ride and spread the alarm" },
            { id: 'line-013', text: "Through every Middlesex village and farm," },
            { id: 'line-014', text: "For the country-folk to be up and to arm.”" }
          ]
        },
        {
          id: "crossing-to-charlestown",
          title: "Crossing to Charlestown",
          startsStanza: true,
          segments: [
            { id: 'line-015', text: "Then he said “Good night!” and with muffled oar" },
            { id: 'line-016', text: "Silently rowed to the Charlestown shore," },
            { id: 'line-017', text: "Just as the moon rose over the bay," },
            { id: 'line-018', text: "Where swinging wide at her moorings lay" },
            { id: 'line-019', text: "The Somerset, British man-of-war:" },
            { id: 'line-020', text: "A phantom ship, with each mast and spar" },
            { id: 'line-021', text: "Across the moon, like a prison-bar," },
            { id: 'line-022', text: "And a huge black hulk, that was magnified" },
            { id: 'line-023', text: "By its own reflection in the tide." }
          ]
        },
        {
          id: "friend-hears-the-troops",
          title: "The friend hears the troops",
          startsStanza: true,
          segments: [
            { id: 'line-024', text: "Meanwhile, his friend, through alley and street" },
            { id: 'line-025', text: "Wanders and watches with eager ears," },
            { id: 'line-026', text: "Till in the silence around him he hears" },
            { id: 'line-027', text: "The muster of men at the barrack door," },
            { id: 'line-028', text: "The sound of arms, and the tramp of feet," },
            { id: 'line-029', text: "And the measured tread of the grenadiers" },
            { id: 'line-030', text: "Marching down to their boats on the shore." }
          ]
        },
        {
          id: "climbing-the-tower",
          title: "Climbing the church tower",
          startsStanza: true,
          segments: [
            { id: 'line-031', text: "Then he climbed to the tower of the church," },
            { id: 'line-032', text: "Up the wooden stairs, with stealthy tread," },
            { id: 'line-033', text: "To the belfry-chamber overhead," },
            { id: 'line-034', text: "And startled the pigeons from their perch" },
            { id: 'line-035', text: "On the sombre rafters, that round him made" },
            { id: 'line-036', text: "Masses and moving shapes of shade,—" },
            { id: 'line-037', text: "By the trembling ladder, steep and tall," },
            { id: 'line-038', text: "To the highest window in the wall," },
            { id: 'line-039', text: "Where he paused to listen and look down" },
            { id: 'line-040', text: "A moment on the roofs of the town," },
            { id: 'line-041', text: "And the moonlight flowing over all." }
          ]
        },
        {
          id: "churchyard-and-bridge-of-boats",
          title: "The churchyard and the bridge of boats",
          startsStanza: true,
          segments: [
            { id: 'line-042', text: "Beneath, in the churchyard, lay the dead," },
            { id: 'line-043', text: "In their night-encampment on the hill," },
            { id: 'line-044', text: "Wrapped in silence so deep and still" },
            { id: 'line-045', text: "That he could hear, like a sentinel’s tread," },
            { id: 'line-046', text: "The watchful night-wind, as it went" },
            { id: 'line-047', text: "Creeping along from tent to tent," },
            { id: 'line-048', text: "And seeming to whisper, “All is well!”" },
            { id: 'line-049', text: "A moment only he feels the spell" },
            { id: 'line-050', text: "Of the place and the hour, and the secret dread" },
            { id: 'line-051', text: "Of the lonely belfry and the dead;" },
            { id: 'line-052', text: "For suddenly all his thoughts are bent" },
            { id: 'line-053', text: "On a shadowy something far away," },
            { id: 'line-054', text: "Where the river widens to meet the bay,—" },
            { id: 'line-055', text: "A line of black, that bends and floats" },
            { id: 'line-056', text: "On the rising tide, like a bridge of boats." }
          ]
        },
        {
          id: "waiting-on-the-opposite-shore",
          title: "Waiting on the opposite shore",
          startsStanza: true,
          segments: [
            { id: 'line-057', text: "Meanwhile, impatient to mount and ride," },
            { id: 'line-058', text: "Booted and spurred, with a heavy stride," },
            { id: 'line-059', text: "On the opposite shore walked Paul Revere." },
            { id: 'line-060', text: "Now he patted his horse’s side," },
            { id: 'line-061', text: "Now gazed on the landscape far and near," },
            { id: 'line-062', text: "Then impetuous stamped the earth," },
            { id: 'line-063', text: "And turned and tightened his saddle-girth;" },
            { id: 'line-064', text: "But mostly he watched with eager search" },
            { id: 'line-065', text: "The belfry-tower of the old North Church," },
            { id: 'line-066', text: "As it rose above the graves on the hill," },
            { id: 'line-067', text: "Lonely and spectral and sombre and still." }
          ]
        },
        {
          id: "two-lanterns",
          title: "The two lanterns",
          startsStanza: false,
          segments: [
            { id: 'line-068', text: "And lo! as he looks, on the belfry’s height," },
            { id: 'line-069', text: "A glimmer, and then a gleam of light!" },
            { id: 'line-070', text: "He springs to the saddle, the bridle he turns," },
            { id: 'line-071', text: "But lingers and gazes, till full on his sight" },
            { id: 'line-072', text: "A second lamp in the belfry burns!" }
          ]
        },
        {
          id: "ride-begins",
          title: "The ride begins",
          startsStanza: true,
          segments: [
            { id: 'line-073', text: "A hurry of hoofs in a village-street," },
            { id: 'line-074', text: "A shape in the moonlight, a bulk in the dark," },
            { id: 'line-075', text: "And beneath from the pebbles, in passing, a spark" },
            { id: 'line-076', text: "Struck out by a steed that flies fearless and fleet:" },
            { id: 'line-077', text: "That was all! And yet, through the gloom and the light," },
            { id: 'line-078', text: "The fate of a nation was riding that night;" },
            { id: 'line-079', text: "And the spark struck out by that steed, in his flight," },
            { id: 'line-080', text: "Kindled the land into flame with its heat." }
          ]
        },
        {
          id: "mystic-river",
          title: "The Mystic River",
          startsStanza: true,
          segments: [
            { id: 'line-081', text: "He has left the village and mounted the steep," },
            { id: 'line-082', text: "And beneath him, tranquil and broad and deep," },
            { id: 'line-083', text: "Is the Mystic, meeting the ocean tides;" },
            { id: 'line-084', text: "And under the alders, that skirt its edge," },
            { id: 'line-085', text: "Now soft on the sand, now loud on the ledge," },
            { id: 'line-086', text: "Is heard the tramp of his steed as he rides." }
          ]
        },
        {
          id: "midnight-at-medford",
          title: "Midnight at Medford",
          startsStanza: true,
          segments: [
            { id: 'line-087', text: "It was twelve by the village clock" },
            { id: 'line-088', text: "When he crossed the bridge into Medford town." },
            { id: 'line-089', text: "He heard the crowing of the cock," },
            { id: 'line-090', text: "And the barking of the farmer’s dog," },
            { id: 'line-091', text: "And felt the damp of the river-fog," },
            { id: 'line-092', text: "That rises when the sun goes down." }
          ]
        },
        {
          id: "one-oclock-at-lexington",
          title: "One o’clock at Lexington",
          startsStanza: true,
          segments: [
            { id: 'line-093', text: "It was one by the village clock," },
            { id: 'line-094', text: "When he galloped into Lexington." },
            { id: 'line-095', text: "He saw the gilded weathercock" },
            { id: 'line-096', text: "Swim in the moonlight as he passed," },
            { id: 'line-097', text: "And the meeting-house windows, blank and bare," },
            { id: 'line-098', text: "Gaze at him with a spectral glare," },
            { id: 'line-099', text: "As if they already stood aghast" },
            { id: 'line-100', text: "At the bloody work they would look upon." }
          ]
        },
        {
          id: "two-oclock-at-concord",
          title: "Two o’clock at Concord",
          startsStanza: true,
          segments: [
            { id: 'line-101', text: "It was two by the village clock," },
            { id: 'line-102', text: "When he came to the bridge in Concord town." },
            { id: 'line-103', text: "He heard the bleating of the flock," },
            { id: 'line-104', text: "And the twitter of birds among the trees," },
            { id: 'line-105', text: "And felt the breath of the morning breeze" },
            { id: 'line-106', text: "Blowing over the meadows brown." },
            { id: 'line-107', text: "And one was safe and asleep in his bed" },
            { id: 'line-108', text: "Who at the bridge would be first to fall," },
            { id: 'line-109', text: "Who that day would be lying dead," },
            { id: 'line-110', text: "Pierced by a British musket-ball." }
          ]
        },
        {
          id: "the-fighting",
          title: "The fighting that followed",
          startsStanza: true,
          segments: [
            { id: 'line-111', text: "You know the rest. In the books you have read," },
            { id: 'line-112', text: "How the British Regulars fired and fled,—" },
            { id: 'line-113', text: "How the farmers gave them ball for ball," },
            { id: 'line-114', text: "From behind each fence and farmyard-wall," },
            { id: 'line-115', text: "Chasing the red-coats down the lane," },
            { id: 'line-116', text: "Then crossing the fields to emerge again" },
            { id: 'line-117', text: "Under the trees at the turn of the road," },
            { id: 'line-118', text: "And only pausing to fire and load." }
          ]
        },
        {
          id: "cry-through-middlesex",
          title: "The cry through Middlesex",
          startsStanza: true,
          segments: [
            { id: 'line-119', text: "So through the night rode Paul Revere;" },
            { id: 'line-120', text: "And so through the night went his cry of alarm" },
            { id: 'line-121', text: "To every Middlesex village and farm,—" },
            { id: 'line-122', text: "A cry of defiance, and not of fear," },
            { id: 'line-123', text: "A voice in the darkness, a knock at the door," },
            { id: 'line-124', text: "And a word that shall echo forevermore!" }
          ]
        },
        {
          id: "legacy",
          title: "The legacy",
          startsStanza: false,
          segments: [
            { id: 'line-125', text: "For, borne on the night-wind of the Past," },
            { id: 'line-126', text: "Through all our history, to the last," },
            { id: 'line-127', text: "In the hour of darkness and peril and need," },
            { id: 'line-128', text: "The people will waken and listen to hear" },
            { id: 'line-129', text: "The hurrying hoof-beats of that steed," },
            { id: 'line-130', text: "And the midnight message of Paul Revere." }
          ]
        }
      ]
    },
    {
      id: 'gettysburg-address',
      contentVersion: 1,
      title: 'Gettysburg Address',
      author: 'Abraham Lincoln',
      edition: 'Bliss copy',
      sourceName: "Bliss copy (1864), the version inscribed at the Lincoln Memorial; transcription from Abraham Lincoln Online, checked against the manuscript image",
      sourceUrl: 'https://www.abrahamlincolnonline.org/lincoln/speeches/gettysburg.htm',
      type: 'speech',
      unitName: 'phrase',
      sections: [
        {
          id: "s01",
          title: "Four score and seven years ago",
          startsParagraph: true,
          segments: [
            { id: 's01-p1', text: "Four score and seven years ago our fathers brought forth on this continent," },
            { id: 's01-p2', text: "a new nation, conceived in Liberty," },
            { id: 's01-p3', text: "and dedicated to the proposition that all men are created equal." }
          ]
        },
        {
          id: "s02",
          title: "Now we are engaged in a great civil war",
          startsParagraph: true,
          segments: [
            { id: 's02-p1', text: "Now we are engaged in a great civil war," },
            { id: 's02-p2', text: "testing whether that nation, or any nation so conceived and so dedicated," },
            { id: 's02-p3', text: "can long endure." }
          ]
        },
        {
          id: "s03",
          title: "We are met on a great battle-field",
          startsParagraph: false,
          segments: [
            { id: 's03-p1', text: "We are met on a great battle-field of that war." }
          ]
        },
        {
          id: "s04",
          title: "We have come to dedicate",
          startsParagraph: false,
          segments: [
            { id: 's04-p1', text: "We have come to dedicate a portion of that field," },
            { id: 's04-p2', text: "as a final resting place for those who here gave their lives" },
            { id: 's04-p3', text: "that that nation might live." }
          ]
        },
        {
          id: "s05",
          title: "It is altogether fitting and proper",
          startsParagraph: false,
          segments: [
            { id: 's05-p1', text: "It is altogether fitting and proper that we should do this." }
          ]
        },
        {
          id: "s06",
          title: "But, in a larger sense",
          startsParagraph: true,
          segments: [
            { id: 's06-p1', text: "But, in a larger sense," },
            { id: 's06-p2', text: "we can not dedicate—" },
            { id: 's06-p3', text: "we can not consecrate—" },
            { id: 's06-p4', text: "we can not hallow—" },
            { id: 's06-p5', text: "this ground." }
          ]
        },
        {
          id: "s07",
          title: "The brave men, living and dead",
          startsParagraph: false,
          segments: [
            { id: 's07-p1', text: "The brave men, living and dead, who struggled here," },
            { id: 's07-p2', text: "have consecrated it," },
            { id: 's07-p3', text: "far above our poor power to add or detract." }
          ]
        },
        {
          id: "s08",
          title: "The world will little note",
          startsParagraph: false,
          segments: [
            { id: 's08-p1', text: "The world will little note, nor long remember what we say here," },
            { id: 's08-p2', text: "but it can never forget what they did here." }
          ]
        },
        {
          id: "s09",
          title: "It is for us the living",
          startsParagraph: false,
          segments: [
            { id: 's09-p1', text: "It is for us the living, rather," },
            { id: 's09-p2', text: "to be dedicated here to the unfinished work" },
            { id: 's09-p3', text: "which they who fought here have thus far so nobly advanced." }
          ]
        },
        {
          id: "s10",
          title: "It is rather for us to be here dedicated",
          startsParagraph: false,
          segments: [
            { id: 's10-p1', text: "It is rather for us to be here dedicated to the great task remaining before us—" },
            { id: 's10-p2', text: "that from these honored dead we take increased devotion" },
            { id: 's10-p3', text: "to that cause for which they gave the last full measure of devotion—" },
            { id: 's10-p4', text: "that we here highly resolve that these dead shall not have died in vain—" },
            { id: 's10-p5', text: "that this nation, under God, shall have a new birth of freedom—" },
            { id: 's10-p6', text: "and that government of the people," },
            { id: 's10-p7', text: "by the people," },
            { id: 's10-p8', text: "for the people," },
            { id: 's10-p9', text: "shall not perish from the earth." }
          ]
        }
      ]
    }
  ];

  function getWorks() {
    return WORKS;
  }

  function getWork(id) {
    for (var i = 0; i < WORKS.length; i++) {
      if (WORKS[i].id === id) return WORKS[i];
    }
    return null;
  }

  function getSection(work, sectionId) {
    if (!work) return null;
    for (var i = 0; i < work.sections.length; i++) {
      if (work.sections[i].id === sectionId) return work.sections[i];
    }
    return null;
  }

  function sectionIndex(work, sectionId) {
    for (var i = 0; i < work.sections.length; i++) {
      if (work.sections[i].id === sectionId) return i;
    }
    return -1;
  }

  // A phrase that ends in an em dash runs straight into the next phrase.
  function needsSpaceAfter(text) {
    return !/—$/.test(text);
  }

  // Join segments of one section the way they are printed.
  function joinSegments(work, segments) {
    if (work.type === 'poem') {
      return segments.map(function (s) { return s.text; }).join('\n');
    }
    var out = '';
    segments.forEach(function (seg, i) {
      if (i === 0) out = seg.text;
      else out += (needsSpaceAfter(out) ? ' ' : '') + seg.text;
    });
    return out;
  }

  function sectionText(work, section) {
    return joinSegments(work, section.segments);
  }

  // Canonical text for a run of sections: stanzas and paragraphs are
  // separated by a blank line.
  function textForSections(work, sections) {
    var out = '';
    sections.forEach(function (sec, i) {
      var t = sectionText(work, sec);
      if (i === 0) {
        out = t;
      } else if (work.type === 'poem') {
        out += (sec.startsStanza ? '\n\n' : '\n') + t;
      } else {
        out += (sec.startsParagraph ? '\n\n' : (needsSpaceAfter(out) ? ' ' : '')) + t;
      }
    });
    return out;
  }

  function workText(work) {
    return textForSections(work, work.sections);
  }

  function segmentTotal(work) {
    var n = 0;
    work.sections.forEach(function (s) { n += s.segments.length; });
    return n;
  }

  // Line numbers (poem) or phrase numbers (speech) of a section, counted
  // from the start of the work, 1-based.
  function sectionRange(work, sectionId) {
    var n = 0;
    for (var i = 0; i < work.sections.length; i++) {
      var s = work.sections[i];
      if (s.id === sectionId) return { first: n + 1, last: n + s.segments.length };
      n += s.segments.length;
    }
    return null;
  }

  function unitWord(work, count) {
    var u = work.unitName || 'segment';
    return count === 1 ? u : u + 's';
  }

  function wholeName(work) {
    return work.type === 'poem' ? 'the whole poem' : 'the whole speech';
  }

  MA.content = {
    getWorks: getWorks,
    getWork: getWork,
    getSection: getSection,
    sectionIndex: sectionIndex,
    joinSegments: joinSegments,
    sectionText: sectionText,
    textForSections: textForSections,
    workText: workText,
    segmentTotal: segmentTotal,
    sectionRange: sectionRange,
    unitWord: unitWord,
    wholeName: wholeName,
    needsSpaceAfter: needsSpaceAfter
  };
})(window.MemorizeApp = window.MemorizeApp || {});
