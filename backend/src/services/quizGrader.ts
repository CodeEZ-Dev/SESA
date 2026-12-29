import { QuestionType } from '@prisma/client';

export interface GradeResult {
  isCorrect: boolean;
  formattedCorrectAnswer: string;
  formattedStudentAnswer: string;
}

function normalizeText(value: unknown): string {
  return String(value ?? '')
    .normalize('NFC')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

export function gradeQuestion(
  type: QuestionType,
  rawCorrectAnswer: string,
  submittedAnswer: unknown
): GradeResult {
  let parsedCorrect: unknown = rawCorrectAnswer;
  try {
    parsedCorrect = JSON.parse(rawCorrectAnswer);
  } catch {
    parsedCorrect = rawCorrectAnswer;
  }

  switch (type) {
    case QuestionType.MULTIPLE_CHOICE: {
      const expected = normalizeText(parsedCorrect);
      const actual = normalizeText(submittedAnswer);
      return {
        isCorrect: expected.length > 0 && expected === actual,
        formattedCorrectAnswer: String(parsedCorrect),
        formattedStudentAnswer: String(submittedAnswer ?? ''),
      };
    }

    case QuestionType.TRUE_FALSE: {
      const expectedBool = String(parsedCorrect).toLowerCase() === 'true';
      const actualBool =
        submittedAnswer === true || String(submittedAnswer).toLowerCase() === 'true';
      return {
        isCorrect: expectedBool === actualBool,
        formattedCorrectAnswer: expectedBool ? 'True' : 'False',
        formattedStudentAnswer: actualBool ? 'True' : 'False',
      };
    }

    case QuestionType.NUMERIC: {
      const expectedNum = Number(parsedCorrect);
      const actualNum = Number(String(submittedAnswer ?? '').trim());
      const isValid =
        !Number.isNaN(expectedNum) &&
        !Number.isNaN(actualNum) &&
        String(submittedAnswer ?? '').trim() !== '' &&
        Math.abs(expectedNum - actualNum) < 1e-6;
      return {
        isCorrect: isValid,
        formattedCorrectAnswer: String(parsedCorrect),
        formattedStudentAnswer: String(submittedAnswer ?? ''),
      };
    }

    case QuestionType.FILL_IN_THE_BLANK:
    case QuestionType.BASIC_TYPING: {
      const acceptedList = Array.isArray(parsedCorrect)
        ? parsedCorrect.map((v) => normalizeText(v))
        : [normalizeText(parsedCorrect)];
      const actual = normalizeText(submittedAnswer);
      const displayCorrect = Array.isArray(parsedCorrect)
        ? String(parsedCorrect[0])
        : String(parsedCorrect);
      return {
        isCorrect: actual.length > 0 && acceptedList.includes(actual),
        formattedCorrectAnswer: displayCorrect,
        formattedStudentAnswer: String(submittedAnswer ?? ''),
      };
    }

    case QuestionType.MATCH_FOLLOWING: {
      // Expected is Record<string, string> e.g. {"2 + 3": "5", "4 × 2": "8"}
      const expectedObj =
        typeof parsedCorrect === 'object' && parsedCorrect !== null
          ? (parsedCorrect as Record<string, string>)
          : {};
      const actualObj =
        typeof submittedAnswer === 'object' && submittedAnswer !== null
          ? (submittedAnswer as Record<string, unknown>)
          : {};

      const keys = Object.keys(expectedObj);
      const isCorrect =
        keys.length > 0 &&
        keys.every(
          (k) => normalizeText(actualObj[k]) === normalizeText(expectedObj[k])
        );

      const formattedCorrect = keys.map((k) => `${k} → ${expectedObj[k]}`).join(', ');
      const formattedActual = keys
        .map((k) => `${k} → ${String(actualObj[k] ?? '?')}`)
        .join(', ');

      return {
        isCorrect,
        formattedCorrectAnswer: formattedCorrect,
        formattedStudentAnswer: formattedActual,
      };
    }

    case QuestionType.ORDERING: {
      const expectedArr = Array.isArray(parsedCorrect) ? parsedCorrect.map(normalizeText) : [];
      const actualArr = Array.isArray(submittedAnswer) ? submittedAnswer.map(normalizeText) : [];
      const isCorrect =
        expectedArr.length > 0 &&
        expectedArr.length === actualArr.length &&
        expectedArr.every((v, idx) => v === actualArr[idx]);
      return {
        isCorrect,
        formattedCorrectAnswer: Array.isArray(parsedCorrect)
          ? parsedCorrect.join(' → ')
          : String(parsedCorrect),
        formattedStudentAnswer: Array.isArray(submittedAnswer)
          ? submittedAnswer.join(' → ')
          : String(submittedAnswer ?? ''),
      };
    }

    case QuestionType.DRAG_DROP:
    case QuestionType.IMAGE_CHOICE: {
      const expected = normalizeText(parsedCorrect);
      const actual = normalizeText(submittedAnswer);
      return {
        isCorrect: expected.length > 0 && expected === actual,
        formattedCorrectAnswer: String(parsedCorrect),
        formattedStudentAnswer: String(submittedAnswer ?? ''),
      };
    }

    default:
      return {
        isCorrect: false,
        formattedCorrectAnswer: String(parsedCorrect),
        formattedStudentAnswer: String(submittedAnswer ?? ''),
      };
  }
}
