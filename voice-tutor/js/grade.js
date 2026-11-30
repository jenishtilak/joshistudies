'use strict';

/*
 * Offline grader for short spoken answers.
 * A child may answer in Tamil, English, or a mix, and the browser's
 * speech recogniser often drops a letter or splits a word. Each key
 * point lists the phrases we accept. We compare tokens, short phrases,
 * and words that were split apart, then turn the hits into 0-3 stars.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.TVTGrade = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  var HIT = 0.7;

  function normalize(raw) {
    var text = String(raw || '').toLowerCase().normalize('NFC');
    text = text.replace(/[௦-௯]/g, function (ch) {
      return String('௦௧௨௩௪௫௬௭௮௯'.indexOf(ch));
    });
    // Tamil vowel signs and the pulli are marks, not letters. Keep them
    // attached to the consonant or the word falls apart.
    text = text.replace(/[\u200B-\u200D\uFEFF]/g, '');
    text = text.replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ');
    return text.replace(/\s+/g, ' ').trim();
  }

  function levenshtein(a, b) {
    if (a === b) return 0;
    if (!a) return b.length;
    if (!b) return a.length;
    if (a.length > 80) a = a.slice(0, 80);
    if (b.length > 80) b = b.slice(0, 80);
    var prev = new Array(b.length + 1);
    var curr = new Array(b.length + 1);
    var i, j, cost;
    for (j = 0; j <= b.length; j++) prev[j] = j;
    for (i = 1; i <= a.length; i++) {
      curr[0] = i;
      for (j = 1; j <= b.length; j++) {
        cost = a.charCodeAt(i - 1) === b.charCodeAt(j - 1) ? 0 : 1;
        curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
      }
      var swap = prev;
      prev = curr;
      curr = swap;
    }
    return prev[b.length];
  }

  function ratio(a, b) {
    if (!a || !b) return 0;
    if (a === b) return 1;
    var dist = levenshtein(a, b);
    return 1 - dist / Math.max(a.length, b.length);
  }

  // "தமிழ்" must not count as a hit inside "தமிழ்நாட்டின்", and "6" must not
  // count inside "16". A one-character suffix such as "engines" still matches "engine".
  function tokenSimilarity(token, alias) {
    if (!token || !alias) return 0;
    if (token === alias) return 1;
    if (token.startsWith(alias) && token.length > alias.length + 1) return 0.42;
    if (alias.startsWith(token) && alias.length > token.length + 2) return 0.4;
    return ratio(token, alias);
  }

  function aliasesOf(point) {
    var list = [];
    var seen = {};
    function add(value) {
      var norm = normalize(value);
      if (!norm || seen[norm]) return;
      seen[norm] = true;
      list.push(norm);
    }
    (point.accept || []).forEach(add);
    if (point.label) {
      add(point.label.ta);
      add(point.label.en);
    }
    return list;
  }

  function scoreAlias(tokens, alias) {
    var parts = alias.split(' ').filter(Boolean);
    if (!tokens.length || !parts.length) return 0;
    var best = 0;
    var w, i, width, slice, phrase, joined, target;

    if (parts.length === 1) {
      for (i = 0; i < tokens.length; i++) {
        best = Math.max(best, tokenSimilarity(tokens[i], parts[0]));
      }
    }

    // Compare a window of the same length as the alias. A shorter window
    // ("vitamin" against "vitamin d") would look wrongly close.
    for (width = parts.length; width <= parts.length + 1; width++) {
      if (width > tokens.length) continue;
      if (width === 1 && parts.length === 1) continue;
      for (i = 0; i + width <= tokens.length; i++) {
        slice = tokens.slice(i, i + width);
        phrase = slice.join(' ');
        var phraseScore = ratio(phrase, alias);
        if (parts.length > 1 && phraseScore < 0.9) {
          var covered = 0;
          parts.forEach(function (part) {
            var partBest = 0;
            slice.forEach(function (tok) {
              partBest = Math.max(partBest, tokenSimilarity(tok, part));
            });
            if (partBest >= 0.8) covered += 1;
          });
          if (covered < parts.length) phraseScore = Math.min(phraseScore, 0.55);
        }
        best = Math.max(best, phraseScore);
      }
    }

    if (parts.length > 1) {
      var idx = 0;
      for (i = 0; i < tokens.length; i++) {
        if (tokenSimilarity(tokens[i], parts[idx]) >= 0.8) idx += 1;
        if (idx === parts.length) {
          best = Math.max(best, 0.92);
          break;
        }
      }
    }

    target = parts.join('');
    if (target.length >= 5) {
      // Also glue a word the recogniser split ("chen" + "nai", "சென்" + "னை").
      var widths = [parts.length];
      if (parts.length === 1) widths.push(2);
      widths.forEach(function (need) {
        var start;
        if (need > tokens.length) return;
        for (start = 0; start + need <= tokens.length; start++) {
          joined = tokens.slice(start, start + need).join('');
          if (joined === target) best = Math.max(best, 0.95);
          else if (Math.abs(joined.length - target.length) <= 1) {
            var squashScore = ratio(joined, target);
            if (squashScore >= 0.9) best = Math.max(best, squashScore);
          }
        }
      });
    }

    return best;
  }

  function pointScore(tokens, point) {
    var aliases = aliasesOf(point);
    var best = 0;
    for (var i = 0; i < aliases.length; i++) {
      best = Math.max(best, scoreAlias(tokens, aliases[i]));
      if (best > 0.97) break;
    }
    return best;
  }

  function starsFor(detail) {
    if (!detail.length) return 0;
    var hits = detail.filter(function (item) { return item.hit; });
    var best = 0;
    var minHit = 1;
    detail.forEach(function (item) {
      if (item.score > best) best = item.score;
      if (item.hit && item.score < minHit) minHit = item.score;
    });
    if (detail.length === 1) {
      if (best >= 0.9) return 3;
      if (best >= 0.78) return 2;
      if (best >= HIT) return 1;
      return 0;
    }
    if (hits.length === detail.length && minHit >= 0.88) return 3;
    if (hits.length === detail.length) return 2;
    if (hits.length > 0) return 1;
    return 0;
  }

  function gradeAnswer(question, transcript) {
    var text = normalize(transcript);
    var tokens = text ? text.split(' ') : [];
    var points = (question && question.keyPoints) || [];
    var detail = points.map(function (point) {
      var score = text ? pointScore(tokens, point) : 0;
      return {
        id: point.id,
        score: score,
        hit: score >= HIT,
        label: point.label || null
      };
    });
    var stars = starsFor(detail);
    var bestScore = detail.reduce(function (max, item) {
      return item.score > max ? item.score : max;
    }, 0);
    var kind = 'wrong';
    if (!text) kind = 'empty';
    else if (stars === 0 && tokens.length >= 8 && bestScore < 0.55) kind = 'noise';
    else if (stars >= 2) kind = 'great';
    else if (stars === 1) kind = 'partial';

    return {
      stars: stars,
      kind: kind,
      transcript: text,
      bestScore: bestScore,
      matchedIds: detail.filter(function (item) { return item.hit; }).map(function (item) { return item.id; }),
      missedIds: detail.filter(function (item) { return !item.hit; }).map(function (item) { return item.id; }),
      detail: detail,
      usedAi: false
    };
  }

  return {
    normalize: normalize,
    gradeAnswer: gradeAnswer
  };
});
