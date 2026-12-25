/**
 * Utility to process question data for consistent display.
 * Specifically handles extracting markdown code blocks (```code```)
 * from questionText and moving them to displayCodeSnippet.
 */
export function formatQuestionDisplay(question) {
  if (!question) return null;

  const rawText = question.questionText || '';
  // Match code blocks like ```python ... ``` or just ``` ... ```
  const codeMatch = rawText.match(/```(?:[a-z]*\n?)?([\s\S]*?)```/);

  let questionText = rawText;
  let codeSnippet = question.codeSnippet || null;

  if (codeMatch) {
    // Extract code
    codeSnippet = codeMatch[1].trim();
    // Remove the code block from the text
    questionText = rawText.replace(/```[\s\S]*?```/, '').trim();
  }

  return {
    ...question,
    questionText,
    displayCodeSnippet: codeSnippet
  };
}
