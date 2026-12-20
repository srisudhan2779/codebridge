const lessonSeeds = [
  ["Welcome to Python", "Python and the interpreter", "beginner", "Understand how Python interprets instructions and why readable code matters."],
  ["Writing Your First Program", "first programs", "beginner", "Create, save, and run a complete Python program."],
  ["Using print()", "print and output", "beginner", "Use print() to communicate program results clearly."],
  ["Comments and Readability", "comments", "beginner", "Explain code with comments while keeping programs maintainable."],
  ["Variables", "variables", "beginner", "Store and reuse values using meaningful variable names."],
  ["Strings", "string values", "beginner", "Work with text values and simple string operations."],
  ["Numbers and Arithmetic", "numeric arithmetic", "beginner", "Use integers and floats in calculations."],
  ["Operator Precedence", "operator precedence", "beginner", "Predict the order in which Python evaluates expressions."],
  ["Type Conversion", "type conversion", "beginner", "Convert values between strings, integers, and floats safely."],
  ["Getting User Input", "input()", "beginner", "Collect text and numeric information from a user."],
  ["Boolean Values", "boolean values", "beginner", "Represent true and false conditions."],
  ["Comparison Operators", "comparison operators", "beginner", "Compare values with equality and ordering operators."],
  ["Logical Operators", "and, or, not", "beginner", "Combine conditions using logical operators."],
  ["if Statements", "if statements", "beginner", "Control a program with a basic conditional branch."],
  ["else and elif", "alternative branches", "beginner", "Handle multiple possible outcomes in decision-making code."],
  ["Nested Conditions", "nested conditions", "beginner", "Organize related decisions and avoid unclear branching."],
  ["Lists", "lists", "beginner", "Create ordered collections and access their items."],
  ["List Methods", "list operations", "beginner", "Add, remove, and search list items."],
  ["Tuples", "tuples", "beginner", "Use immutable sequences for fixed groups of values."],
  ["Ranges", "ranges", "beginner", "Generate sequences of integers for loops and calculations."],
  ["for Loops", "for loops", "beginner", "Repeat actions for every item in a sequence."],
  ["while Loops", "while loops", "beginner", "Repeat actions until a condition changes."],
  ["Loop Control", "break and continue", "beginner", "Stop or skip loop iterations when conditions require it."],
  ["String Iteration", "string iteration", "beginner", "Process text character by character."],
  ["Functions", "functions", "beginner", "Package reusable behavior into named functions."],
  ["Parameters and Arguments", "function parameters", "intermediate", "Pass information into functions using parameters."],
  ["Return Values", "return values", "intermediate", "Send results back from a function to its caller."],
  ["Default Parameters", "default arguments", "intermediate", "Give function parameters useful fallback values."],
  ["Local and Global Scope", "variable scope", "intermediate", "Understand where variables are available."],
  ["Dictionaries", "dictionaries", "intermediate", "Store and retrieve labeled data using key-value pairs."],
  ["Dictionary Methods", "dictionary operations", "intermediate", "Update, inspect, and remove dictionary data."],
  ["Sets", "sets", "intermediate", "Represent unique, unordered collections."],
  ["List Comprehensions", "list comprehensions", "intermediate", "Build transformed lists with concise, readable expressions."],
  ["Nested Collections", "nested collections", "intermediate", "Organize structured data with collections inside collections."],
  ["Working with Files", "file input and output", "intermediate", "Read and write text files responsibly."],
  ["Exceptions", "exception handling", "intermediate", "Handle expected errors without crashing a program."],
  ["Modules", "modules", "intermediate", "Organize code and reuse useful modules."],
  ["Packages", "packages", "intermediate", "Install and import third-party Python packages."],
  ["String Methods", "string methods", "intermediate", "Clean and transform text with built-in methods."],
  ["Random and Math", "random and math", "intermediate", "Use standard-library tools for calculations and random choices."],
  ["Object-Oriented Classes", "classes", "advanced", "Define types that combine data and behavior."],
  ["Constructors and Attributes", "object attributes", "advanced", "Initialize objects and store instance state."],
  ["Methods", "object methods", "advanced", "Add behavior to classes with instance methods."],
  ["Inheritance", "inheritance", "advanced", "Reuse and specialize behavior through class inheritance."],
  ["Type Hints", "type hints", "advanced", "Document expected types for clearer, safer code."],
  ["Debugging", "debugging", "advanced", "Use traceback, print, and debugger techniques to diagnose defects."],
  ["Testing with unittest", "unit testing", "advanced", "Write repeatable tests for Python functions."],
  ["APIs with urllib", "HTTP APIs", "advanced", "Request JSON data from a web API and handle responses."],
  ["Project Planning", "project structure", "advanced", "Break a larger program into functions and data boundaries."],
  ["Capstone Project", "capstone project", "advanced", "Integrate core Python concepts into a complete application."]
];

function makeQuiz(title, concept, index) {
  return [
    { question: `What is the main purpose of ${concept} in this lesson?`, options: ["To store or control behavior related to the lesson topic", "To make Python faster automatically", "To delete all variables", "To replace every function"], answer: 0, explanation: `${concept} is used to express the lesson's central behavior clearly and predictably in Python.` },
    { question: `Which approach is usually clearest when applying ${concept}?`, options: ["Copy code without reading it", "Use meaningful names and predictable structure", "Hide important steps", "Avoid testing"], answer: 1, explanation: "Clear naming and small, testable steps make code easier to understand and maintain." },
    { question: `Before using ${concept}, what should you verify?`, options: ["The computer wallpaper", "The intended data and required result", "Only the final line number", "That comments are removed"], answer: 1, explanation: "Knowing the input, output, and conditions prevents using a language feature incorrectly." },
    { question: `A reliable ${title} solution should also be:`, options: ["Impossible to debug", "Tested with normal and edge cases", "Dependent on magic numbers", "Free of comments"], answer: 1, explanation: "Testing both typical inputs and boundary cases helps reveal mistakes." },
    { question: `Which learning habit best strengthens your understanding of ${concept}?`, options: ["Memorize output without experiments", "Modify examples and predict the result before running", "Skip all practice exercises", "Use many unrelated features"], answer: 1, explanation: "Small experiments with a prediction and result help build accurate mental models." }
  ];
}

export const lessons = lessonSeeds.map(([title, concept, level, objective], i) => {
  const number = i + 1;
  const id = `python-${String(number).padStart(2, "0")}`;
  const minutes = level === "beginner" ? 25 : level === "intermediate" ? 35 : 45;
  return {
    id,
    number,
    title,
    level,
    minutes,
    objectives: [
      objective,
      `Recognize when ${concept} is the appropriate Python tool.`,
      "Practice the idea in a small, verifiable example."
    ],
    summary: `${title} introduces ${concept} as a practical Python concept. You will connect the idea to a readable example, explain how it behaves, and apply it through guided exercises.`,
    explanation: [
      `Python represents instructions as statements that run from top to bottom unless control structures change that flow. In this lesson, ${concept} helps you express one important part of that flow. The key is to identify the input, the operation, and the expected result before writing code.`,
      `Read a small example line by line. Notice how names describe data, how operators or calls perform work, and how output communicates the result. Changing one value is a useful way to test whether you understand the behavior instead of merely copying syntax.`,
      `As programs grow, use whitespace and comments carefully. Choose a small purpose for each block, avoid unnecessary complexity, and test the result with more than one input. These habits make ${concept} easier to combine with later lessons.`
    ],
    code: concept === "first programs"
      ? `print("Welcome to CodeBridge")\nprint("My Python journey starts here")`
      : `# Demonstrate ${concept}\nname = "Avery"\nprint(f"Learning {concept} with {name}")`,
    applications: [
      `User onboarding and settings interfaces use ${concept} to transform entered information into a clear result.`,
      `Data analysis, games, school projects, and automation scripts all use ${concept} as a building block.`,
      `When debugging, trace which values enter and leave the code that uses ${concept}.`
    ],
    exercises: [
      { instruction: `Write a short Python example that demonstrates ${concept}. Use a meaningful variable name and print the result.`, hint: "Start with one data value, perform the lesson operation, then print or explain the outcome.", solution: `# Starter solution\nvalue = "CodeBridge"\nprint(f"{value}: {concept}")` },
      { instruction: `Modify the example for a second real-world case, then add a comment explaining the result.`, hint: "Reuse the same structure but change the input and expected output.", solution: `# Another real-world case\nitem = "Python lesson"\nstatus = "in progress"\nprint(f"{item}: {status}")` }
    ],
    quiz: makeQuiz(title, concept, i)
  };
});
