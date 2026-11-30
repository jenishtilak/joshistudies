'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const grade = require('../js/grade.js');
const server = require('../server.js');

const content = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/content.json'), 'utf8'));

function eachQuestion(fn) {
  content.classes.forEach(function (cls) {
    (cls.subjects || []).forEach(function (sub) {
      (sub.lessons || []).forEach(function (lesson) {
        lesson.questions.forEach(function (question, index) {
          fn(question, lesson, cls, index);
        });
      });
    });
  });
}

test('lesson bank matches the hackathon brief', function () {
  const c9 = content.classes.find(function (cls) { return cls.id === 'c9'; });
  assert.ok(c9);
  assert.equal(c9.subjects.length, 1);
  assert.equal(c9.subjects[0].lessons.length, 3);
  c9.subjects[0].lessons.forEach(function (lesson) {
    assert.equal(lesson.questions.length, 5, lesson.id);
  });
  const levels = content.classes.map(function (cls) { return cls.level; });
  assert.deepEqual(levels, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
});

test('every published answer earns 3 stars in Tamil and English', function () {
  eachQuestion(function (question) {
    ['ta', 'en'].forEach(function (lang) {
      const result = grade.gradeAnswer(question, question.answer[lang]);
      assert.equal(result.stars, 3, question.id + ' ' + lang + ' "' + question.answer[lang] + '" -> ' + result.stars + ' best ' + result.bestScore);
    });
  });
});

test('a wrong answer does not pass', function () {
  eachQuestion(function (question) {
    const result = grade.gradeAnswer(question, 'banana');
    assert.equal(result.stars, 0, question.id);
  });
});

test('fuzzy, mixed, and echoed speech', function () {
  const capital = content.classes.find(function (cls) { return cls.id === 'c9'; }).subjects[0].lessons[0].questions[0];
  assert.ok(grade.gradeAnswer(capital, 'the capital is chennai').stars >= 2);
  assert.ok(grade.gradeAnswer(capital, 'chenai').stars >= 2);
  assert.ok(grade.gradeAnswer(capital, 'சென் னை').stars >= 2);
  assert.equal(grade.gradeAnswer(capital, 'delhi').stars, 0);
  assert.equal(grade.gradeAnswer(capital, '').kind, 'empty');

  const language = content.classes.find(function (cls) { return cls.id === 'c9'; }).subjects[0].lessons[0].questions[1];
  assert.equal(grade.gradeAnswer(language, language.prompt.ta).stars, 0);
  assert.equal(grade.gradeAnswer(language, 'தமிழ்').stars, 3);

  const districts = content.classes.find(function (cls) { return cls.id === 'c9'; }).subjects[0].lessons[0].questions[3];
  assert.equal(grade.gradeAnswer(districts, 'there are 38 districts').stars, 3);
  assert.equal(grade.gradeAnswer(districts, 'thirty eight').stars, 3);
  assert.equal(grade.gradeAnswer(districts, '௩௮').stars, 3);
  assert.equal(grade.gradeAnswer(districts, '380').stars, 0);
  assert.equal(grade.gradeAnswer(districts, 'I think maybe it is around forty something').kind, 'noise');

  const fuel = content.classes.find(function (cls) { return cls.id === 'c9'; }).subjects[0].lessons[2].questions[4];
  assert.equal(grade.gradeAnswer(fuel, 'coal').stars, 1);
  assert.equal(grade.gradeAnswer(fuel, 'coal and water').stars, 3);

  const steam = content.classes.find(function (cls) { return cls.id === 'c9'; }).subjects[0].lessons[2].questions[1];
  assert.equal(grade.gradeAnswer(steam, 'engineer').stars, 0);
  assert.ok(grade.gradeAnswer(steam, 'steam engine').stars >= 2);
});

test('placeholder keys stay offline', function () {
  assert.equal(server.keyIsReal(''), false);
  assert.equal(server.keyIsReal('sk-your-key-here'), false);
  assert.equal(server.keyIsReal('changeme'), false);
  assert.equal(server.keyIsReal('sk-live-example-key-123456'), true);
});
