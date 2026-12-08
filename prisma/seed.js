const { PrismaClient } = require("@prisma/client");
const crypto = require("crypto");

const prisma = new PrismaClient();

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

async function main() {
  console.log("Seeding LPU QBank database...");

  // Clean existing records in reverse dependency order
  await prisma.attemptAnswer.deleteMany();
  await prisma.assessmentAttempt.deleteMany();
  await prisma.assessment.deleteMany();
  await prisma.paperQuestion.deleteMany();
  await prisma.examPaper.deleteMany();
  await prisma.blueprintRow.deleteMany();
  await prisma.blueprint.deleteMany();
  await prisma.moderationComment.deleteMany();
  await prisma.questionVersion.deleteMany();
  await prisma.question.deleteMany();
  await prisma.topic.deleteMany();
  await prisma.courseOutcome.deleteMany();
  await prisma.course.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.contactInquiry.deleteMany();
  await prisma.systemSetting.deleteMany();
  await prisma.user.deleteMany();

  // 1. Users (all 5 roles + extra students for real item analysis)
  // Role IDs: Admin (3-digit), Moderator (4-digit), HoD (5-digit 10000-39999),
  // Faculty (5-digit 40000-99999), Student (6-digit+ 100000+)
  // Login ID follows UNIQUE_ID@edu.in and initial password follows UNIQUE_ID@edu
  const admin = await prisma.user.create({
    data: {
      uniqueId: "101",
      name: "Dr. Rajeev Sharma",
      email: "101@edu.in",
      passwordHash: hashPassword("101@edu"),
      role: "ADMIN",
      department: "Examination Cell",
      status: "ACTIVE",
    },
  });

  const faculty = await prisma.user.create({
    data: {
      uniqueId: "40001",
      name: "Prof. Ananya Verma",
      email: "40001@edu.in",
      passwordHash: hashPassword("40001@edu"),
      role: "FACULTY",
      department: "Computer Science",
      status: "ACTIVE",
    },
  });

  const facultyB = await prisma.user.create({
    data: {
      uniqueId: "40002",
      name: "Prof. Vikramaditya Nair",
      email: "40002@edu.in",
      passwordHash: hashPassword("40002@edu"),
      role: "FACULTY",
      department: "Computer Science",
      status: "ACTIVE",
    },
  });

  const moderator = await prisma.user.create({
    data: {
      uniqueId: "1001",
      name: "Dr. Meenakshi Iyer",
      email: "1001@edu.in",
      passwordHash: hashPassword("1001@edu"),
      role: "MODERATOR",
      department: "Computer Science",
      status: "ACTIVE",
    },
  });

  const hod = await prisma.user.create({
    data: {
      uniqueId: "10001",
      name: "Dr. Gurpreet Singh",
      email: "10001@edu.in",
      passwordHash: hashPassword("10001@edu"),
      role: "HOD",
      department: "Computer Science",
      status: "ACTIVE",
    },
  });

  const student1 = await prisma.user.create({
    data: {
      uniqueId: "100001",
      name: "Aryan Kumar",
      email: "100001@edu.in",
      passwordHash: hashPassword("100001@edu"),
      role: "STUDENT",
      department: "Computer Science",
      rollNumber: "12304512",
      status: "ACTIVE",
    },
  });

  const extraStudents = [];
  const studentNames = [
    ["Riya Kapoor", "100002@edu.in", "12304518", "100002"],
    ["Kabir Malhotra", "100003@edu.in", "12304524", "100003"],
    ["Sneha Patel", "100004@edu.in", "12304531", "100004"],
    ["Aditya Joshi", "100005@edu.in", "12304539", "100005"],
    ["Neha Deshmukh", "100006@edu.in", "12304544", "100006"],
    ["Rohan Mehta", "100007@edu.in", "12304552", "100007"],
    ["Tanvi Bansal", "100008@edu.in", "12304560", "100008"],
  ];

  for (const [name, email, rollNumber, uniqueId] of studentNames) {
    const s = await prisma.user.create({
      data: {
        uniqueId,
        name,
        email,
        passwordHash: hashPassword(`${uniqueId}@edu`),
        role: "STUDENT",
        department: "Computer Science",
        rollNumber,
        status: "ACTIVE",
      },
    });
    extraStudents.push(s);
  }

  await prisma.user.create({
    data: {
      uniqueId: "100009",
      name: "Karanveer Gill",
      email: "100009@edu.in",
      passwordHash: hashPassword("100009@edu"),
      role: "STUDENT",
      department: "Computer Science",
      rollNumber: "12304599",
      status: "INVITED",
    },
  });

  // 2. Courses & Outcomes
  const cs201 = await prisma.course.create({
    data: {
      code: "CS201",
      title: "Data Structures",
      department: "Computer Science",
      semester: "Semester 4",
      credits: 4,
    },
  });

  const cs305 = await prisma.course.create({
    data: {
      code: "CS305",
      title: "Databases",
      department: "Computer Science",
      semester: "Semester 5",
      credits: 4,
    },
  });

  const cs110 = await prisma.course.create({
    data: {
      code: "CS110",
      title: "Programming",
      department: "Computer Science",
      semester: "Semester 1",
      credits: 3,
    },
  });

  const co1 = await prisma.courseOutcome.create({
    data: {
      courseId: cs201.id,
      code: "CO1",
      title: "Basics of data structures",
      description: "Understand linear data structures, asymptotic complexity, and basic trees.",
    },
  });
  const co2 = await prisma.courseOutcome.create({
    data: {
      courseId: cs201.id,
      code: "CO2",
      title: "Trees and traversal",
      description: "Apply binary search trees, AVL rotations, and tree traversals.",
    },
  });
  const co3 = await prisma.courseOutcome.create({
    data: {
      courseId: cs201.id,
      code: "CO3",
      title: "Graphs",
      description: "Analyze graph traversals, cycle detection, and shortest path algorithms.",
    },
  });
  const co4 = await prisma.courseOutcome.create({
    data: {
      courseId: cs201.id,
      code: "CO4",
      title: "Hashing and design",
      description: "Evaluate hashing techniques, collision resolution, and priority heaps.",
    },
  });

  const dbCo1 = await prisma.courseOutcome.create({
    data: {
      courseId: cs305.id,
      code: "CO1",
      title: "Relational model & ER",
      description: "Design ER diagrams and convert them into relational schemas.",
    },
  });
  const dbCo2 = await prisma.courseOutcome.create({
    data: {
      courseId: cs305.id,
      code: "CO2",
      title: "SQL & Normalization",
      description: "Apply SQL queries and normalization up to BCNF.",
    },
  });

  const pgCo1 = await prisma.courseOutcome.create({
    data: {
      courseId: cs110.id,
      code: "CO1",
      title: "Control flow & functions",
      description: "Write modular programs with loops, conditionals, and recursion.",
    },
  });

  // Topics
  const topicTrees = await prisma.topic.create({
    data: { courseId: cs201.id, courseOutcomeId: co1.id, name: "Trees" },
  });
  const topicBalanced = await prisma.topic.create({
    data: { courseId: cs201.id, courseOutcomeId: co2.id, name: "Balanced trees" },
  });
  const topicGraphs = await prisma.topic.create({
    data: { courseId: cs201.id, courseOutcomeId: co3.id, name: "Graphs" },
  });
  const topicHashing = await prisma.topic.create({
    data: { courseId: cs201.id, courseOutcomeId: co4.id, name: "Hashing" },
  });
  const topicHeaps = await prisma.topic.create({
    data: { courseId: cs201.id, courseOutcomeId: co4.id, name: "Heaps" },
  });
  const topicLinear = await prisma.topic.create({
    data: { courseId: cs201.id, courseOutcomeId: co1.id, name: "Stacks & Queues" },
  });
  const topicSql = await prisma.topic.create({
    data: { courseId: cs305.id, courseOutcomeId: dbCo2.id, name: "Normalization" },
  });
  const topicLoops = await prisma.topic.create({
    data: { courseId: cs110.id, courseOutcomeId: pgCo1.id, name: "Recursion" },
  });

  // 3. Rich Question Bank (CS201 + CS305 + CS110 across all 6 types)
  const questionSeeds = [
    // CO1 Remember Easy MCQ (6 items so Set A/B/C and swaps work)
    {
      courseId: cs201.id,
      courseOutcomeId: co1.id,
      topicId: topicTrees.id,
      topicLabel: "Trees",
      authorId: faculty.id,
      type: "MCQ",
      text: "Define a binary search tree and state its ordering property.",
      marks: 1,
      bloomLevel: "Remember",
      difficulty: "Easy",
      optionsJson: JSON.stringify([
        "Left subtree contains keys less than node; right subtree contains keys greater than node",
        "Every node has at most three children sorted level by level",
        "Root node always stores the minimum value in the tree",
        "All leaf nodes must appear at the same depth",
      ]),
      correctAnswer: "0",
      explanation: "In a BST, all keys in the left subtree are strictly smaller and keys in the right subtree are larger.",
      status: "APPROVED",
      timesUsed: 1,
    },
    {
      courseId: cs201.id,
      courseOutcomeId: co1.id,
      topicId: topicLinear.id,
      topicLabel: "Stacks & Queues",
      authorId: faculty.id,
      type: "MCQ",
      text: "Which data structure follows the Last-In-First-Out (LIFO) principle?",
      marks: 1,
      bloomLevel: "Remember",
      difficulty: "Easy",
      optionsJson: JSON.stringify(["Queue", "Stack", "Binary Heap", "Circular Linked List"]),
      correctAnswer: "1",
      explanation: "A Stack inserts and removes elements from the same top end (LIFO).",
      status: "APPROVED",
      timesUsed: 0,
    },
    {
      courseId: cs201.id,
      courseOutcomeId: co1.id,
      topicId: topicLinear.id,
      topicLabel: "Stacks & Queues",
      authorId: faculty.id,
      type: "MCQ",
      text: "What is the worst-case time complexity of accessing an element by index in an array?",
      marks: 1,
      bloomLevel: "Remember",
      difficulty: "Easy",
      optionsJson: JSON.stringify(["O(n)", "O(log n)", "O(1)", "O(n log n)"]),
      correctAnswer: "2",
      explanation: "Arrays store elements in contiguous memory, enabling O(1) offset calculation.",
      status: "APPROVED",
      timesUsed: 0,
    },
    {
      courseId: cs201.id,
      courseOutcomeId: co1.id,
      topicId: topicTrees.id,
      topicLabel: "Trees",
      authorId: facultyB.id,
      type: "MCQ",
      text: "Which traversal of a Binary Search Tree yields keys in sorted ascending order?",
      marks: 1,
      bloomLevel: "Remember",
      difficulty: "Easy",
      optionsJson: JSON.stringify(["Preorder", "Inorder", "Postorder", "Level-order"]),
      correctAnswer: "1",
      explanation: "Inorder traversal visits Left -> Root -> Right, producing sorted order in a BST.",
      status: "APPROVED",
      timesUsed: 0,
    },
    {
      courseId: cs201.id,
      courseOutcomeId: co1.id,
      topicId: topicLinear.id,
      topicLabel: "Stacks & Queues",
      authorId: faculty.id,
      type: "MCQ",
      text: "In a circular queue of size N using an array, when is the queue considered full?",
      marks: 1,
      bloomLevel: "Remember",
      difficulty: "Easy",
      optionsJson: JSON.stringify([
        "(rear + 1) % N == front",
        "front == rear",
        "rear == N - 1",
        "front == -1",
      ]),
      correctAnswer: "0",
      explanation: "Leaving one slot empty distinguishes full from empty via (rear + 1) % N == front.",
      status: "APPROVED",
      timesUsed: 0,
    },
    {
      courseId: cs201.id,
      courseOutcomeId: co1.id,
      topicId: topicTrees.id,
      topicLabel: "Trees",
      authorId: facultyB.id,
      type: "TRUE_FALSE",
      text: "A full binary tree with N internal nodes always has N + 1 leaf nodes.",
      marks: 1,
      bloomLevel: "Understand",
      difficulty: "Easy",
      optionsJson: JSON.stringify(["True", "False"]),
      correctAnswer: "True",
      explanation: "By induction on full binary trees (every internal node has 2 children), leaves = internal + 1.",
      status: "APPROVED",
      timesUsed: 0,
    },

    // CO2 Apply Medium Short (5 items)
    {
      courseId: cs201.id,
      courseOutcomeId: co2.id,
      topicId: topicBalanced.id,
      topicLabel: "Balanced trees",
      authorId: faculty.id,
      type: "SHORT",
      text: "Trace insertion of five keys 10, 20, 30, 25, 5 into an AVL tree and state each rotation.",
      marks: 3,
      bloomLevel: "Apply",
      difficulty: "Medium",
      optionsJson: JSON.stringify([]),
      correctAnswer: "Insert 10, 20, 30 triggers RR (Left) rotation at 10 making 20 root. Insert 25 (no rotation), insert 5 (balanced).",
      explanation: "Key points: RR rotation at 10 (1 mark), intermediate tree state (1 mark), final balance factors (1 mark).",
      status: "APPROVED",
      timesUsed: 1,
    },
    {
      courseId: cs201.id,
      courseOutcomeId: co2.id,
      topicId: topicBalanced.id,
      topicLabel: "Balanced trees",
      authorId: faculty.id,
      type: "SHORT",
      text: "Construct the binary tree whose inorder traversal is D B E A F C and preorder is A B D E C F.",
      marks: 3,
      bloomLevel: "Apply",
      difficulty: "Medium",
      optionsJson: JSON.stringify([]),
      correctAnswer: "Root A; left subtree root B with leaves D, E; right subtree root C with left child F.",
      explanation: "Preorder first element identifies root; inorder splits left and right subtrees.",
      status: "APPROVED",
      timesUsed: 0,
    },
    {
      courseId: cs201.id,
      courseOutcomeId: co2.id,
      topicId: topicBalanced.id,
      topicLabel: "Balanced trees",
      authorId: facultyB.id,
      type: "SHORT",
      text: "Show the steps to delete key 50 from a BST where 50 has two children (inorder successor 55).",
      marks: 3,
      bloomLevel: "Apply",
      difficulty: "Medium",
      optionsJson: JSON.stringify([]),
      correctAnswer: "Find inorder successor 55 (minimum of right subtree), copy 55 to 50's node, delete original 55 node.",
      explanation: "Covers locating successor, copying key, and recursively deleting successor leaf/single-child node.",
      status: "APPROVED",
      timesUsed: 0,
    },
    {
      courseId: cs201.id,
      courseOutcomeId: co2.id,
      topicId: topicBalanced.id,
      topicLabel: "Balanced trees",
      authorId: faculty.id,
      type: "SHORT",
      text: "Explain Left-Right (LR) double rotation in an AVL tree with a 3-node numeric example.",
      marks: 3,
      bloomLevel: "Apply",
      difficulty: "Medium",
      optionsJson: JSON.stringify([]),
      correctAnswer: "Example 30 -> 10 -> 20: Left rotate on 10, then Right rotate on 30 to restore 20 as root.",
      explanation: "1 mark for example, 1 mark for left rotation, 1 mark for right rotation.",
      status: "APPROVED",
      timesUsed: 0,
    },
    {
      courseId: cs201.id,
      courseOutcomeId: co2.id,
      topicId: topicTrees.id,
      topicLabel: "Trees",
      authorId: facultyB.id,
      type: "MATCH",
      text: "Match each tree structure with its guaranteed worst-case search complexity or property.",
      marks: 3,
      bloomLevel: "Understand",
      difficulty: "Medium",
      optionsJson: JSON.stringify([
        { left: "AVL Tree", right: "Strict height balance |bf| <= 1" },
        { left: "Unbalanced BST", right: "O(n) worst-case skewed search" },
        { left: "B-Tree", right: "Disk-friendly multi-way balanced search" },
      ]),
      correctAnswer: JSON.stringify({
        "AVL Tree": "Strict height balance |bf| <= 1",
        "Unbalanced BST": "O(n) worst-case skewed search",
        "B-Tree": "Disk-friendly multi-way balanced search",
      }),
      explanation: "Each pair maps the tree variant to its defining invariant.",
      status: "APPROVED",
      timesUsed: 0,
    },

    // CO3 Analyze Medium Long (3 items)
    {
      courseId: cs201.id,
      courseOutcomeId: co3.id,
      topicId: topicGraphs.id,
      topicLabel: "Graphs",
      authorId: faculty.id,
      type: "LONG",
      text: "Compare BFS and DFS in terms of time complexity, space complexity, data structures used, and typical applications.",
      marks: 8,
      bloomLevel: "Analyze",
      difficulty: "Medium",
      optionsJson: JSON.stringify([]),
      correctAnswer: "Both take O(V+E) time. BFS uses a Queue and finds unweighted shortest paths; DFS uses Stack/Recursion and excels at cycle detection and topological sorting.",
      explanation: "Rubric: Time/Space (2m), Data structures (2m), Shortest path vs Topological/Cycle analysis (4m).",
      status: "APPROVED",
      timesUsed: 1,
    },
    {
      courseId: cs201.id,
      courseOutcomeId: co3.id,
      topicId: topicGraphs.id,
      topicLabel: "Graphs",
      authorId: facultyB.id,
      type: "LONG",
      text: "Analyze Dijkstra's algorithm versus Bellman-Ford algorithm on weighted graphs with negative edges.",
      marks: 8,
      bloomLevel: "Analyze",
      difficulty: "Medium",
      optionsJson: JSON.stringify([]),
      correctAnswer: "Dijkstra (O((V+E)log V)) fails with negative edges due to greedy finalization; Bellman-Ford (O(VE)) handles negative weights and detects negative cycles.",
      explanation: "Rubric: Complexity comparison (3m), Counter-example for Dijkstra (3m), Negative cycle detection (2m).",
      status: "APPROVED",
      timesUsed: 0,
    },
    {
      courseId: cs201.id,
      courseOutcomeId: co3.id,
      topicId: topicGraphs.id,
      topicLabel: "Graphs",
      authorId: faculty.id,
      type: "LONG",
      text: "Trace Kruskal's and Prim's Minimum Spanning Tree algorithms on a 6-vertex connected weighted graph and compare their suitability for sparse vs dense graphs.",
      marks: 8,
      bloomLevel: "Analyze",
      difficulty: "Medium",
      optionsJson: JSON.stringify([]),
      correctAnswer: "Kruskal sorts edges (O(E log E)) using Disjoint Set Union (better for sparse); Prim grows from a vertex with a min-heap (better for dense with adjacency matrix/heap).",
      explanation: "Rubric: Correct MST trace (4m), Sparse vs Dense analysis (4m).",
      status: "APPROVED",
      timesUsed: 0,
    },

    // CO4 Hashing & Design (MCQ + CODE + LONG)
    {
      courseId: cs201.id,
      courseOutcomeId: co4.id,
      topicId: topicHashing.id,
      topicLabel: "Hashing",
      authorId: faculty.id,
      type: "MCQ",
      text: "Which hash function minimises primary clustering for a contiguous integer key set in open addressing?",
      marks: 1,
      bloomLevel: "Understand",
      difficulty: "Easy",
      optionsJson: JSON.stringify([
        "Linear probing with step 1",
        "Double hashing with secondary prime step",
        "Division by power of 2 with linear probe",
        "Constant offset probing",
      ]),
      correctAnswer: "1",
      explanation: "Double hashing computes a key-dependent probe step, eliminating primary and secondary clustering.",
      status: "APPROVED",
      timesUsed: 1,
    },
    {
      courseId: cs201.id,
      courseOutcomeId: co4.id,
      topicId: topicGraphs.id,
      topicLabel: "Graphs",
      authorId: faculty.id,
      type: "CODE",
      text: "Write a function has_cycle(graph) in Python that returns True if a directed graph (adjacency dict) contains a cycle, and False otherwise.",
      marks: 10,
      bloomLevel: "Create",
      difficulty: "Hard",
      optionsJson: JSON.stringify([]),
      correctAnswer: "def has_cycle(graph):\n    visited, stack = set(), set()\n    def dfs(u):\n        visited.add(u)\n        stack.add(u)\n        for v in graph.get(u, []):\n            if v not in visited and dfs(v):\n                return True\n            elif v in stack:\n                return True\n        stack.remove(u)\n        return False\n    return any(dfs(n) for n in graph if n not in visited)",
      explanation: "Uses 3-color DFS (visited + recursion stack) in O(V + E) time.",
      codeConfigJson: JSON.stringify({
        language: "python 3",
        timeLimitSec: 2,
        starterCode: "def has_cycle(graph):\n    visited, stack = set(), set()\n    # Write your DFS cycle check here\n    return False",
        testCases: [
          { input: "{0: [1], 1: [2], 2: [0]}", expectedOutput: "True", hidden: false },
          { input: "{0: [1], 1: [2], 2: []}", expectedOutput: "False", hidden: false },
          { input: "{0: [0]}", expectedOutput: "True", hidden: true },
          { input: "{}", expectedOutput: "False", hidden: true },
        ],
      }),
      status: "APPROVED",
      timesUsed: 1,
    },
    {
      courseId: cs201.id,
      courseOutcomeId: co4.id,
      topicId: topicHeaps.id,
      topicLabel: "Heaps",
      authorId: facultyB.id,
      type: "CODE",
      text: "Implement min_heap_push(heap, val) that inserts an integer into a 0-indexed min-heap array and restores the heap invariant.",
      marks: 10,
      bloomLevel: "Create",
      difficulty: "Hard",
      optionsJson: JSON.stringify([]),
      correctAnswer: "def min_heap_push(heap, val):\n    heap.append(val)\n    i = len(heap) - 1\n    while i > 0:\n        p = (i - 1) // 2\n        if heap[p] > heap[i]:\n            heap[p], heap[i] = heap[i], heap[p]\n            i = p\n        else:\n            break\n    return heap",
      explanation: "Appends element at end and bubbles up while smaller than parent in O(log n).",
      codeConfigJson: JSON.stringify({
        language: "python 3",
        timeLimitSec: 2,
        starterCode: "def min_heap_push(heap, val):\n    # Insert val and sift up\n    return heap",
        testCases: [
          { input: "[2, 5, 8], 1", expectedOutput: "[1, 2, 8, 5]", hidden: false },
          { input: "[], 10", expectedOutput: "[10]", hidden: true },
        ],
      }),
      status: "APPROVED",
      timesUsed: 0,
    },

    // Questions in IN_REVIEW / DRAFT / REJECTED for Moderation Queue & Question Bank filtering
    {
      courseId: cs201.id,
      courseOutcomeId: co3.id,
      topicId: topicGraphs.id,
      topicLabel: "Graphs",
      authorId: faculty.id,
      type: "CODE",
      text: "Write a function has_cycle(graph) that returns True if the directed graph contains a cycle. State the time complexity.",
      marks: 10,
      bloomLevel: "Create",
      difficulty: "Hard",
      optionsJson: JSON.stringify([]),
      correctAnswer: "DFS with recursion stack in O(V+E).",
      explanation: "Checks back-edges in DFS tree.",
      codeConfigJson: JSON.stringify({
        language: "python 3",
        timeLimitSec: 2,
        starterCode: "def has_cycle(graph):\n    visited, stack = set(), set()\n    ...",
        testCases: [
          { input: "{0: [1], 1: [0]}", expectedOutput: "True", hidden: false },
          { input: "{}", expectedOutput: "False", hidden: true },
        ],
      }),
      status: "IN_REVIEW",
      version: 3,
      timesUsed: 0,
    },
    {
      courseId: cs201.id,
      courseOutcomeId: co4.id,
      topicId: topicHashing.id,
      topicLabel: "Hashing",
      authorId: facultyB.id,
      type: "SHORT",
      text: "Explain hashing collisions and compare separate chaining vs quadratic probing.",
      marks: 3,
      bloomLevel: "Understand",
      difficulty: "Medium",
      optionsJson: JSON.stringify([]),
      correctAnswer: "Collision occurs when two keys map to the same slot; chaining uses linked buckets while quadratic probing uses h(k)+i^2.",
      explanation: "Compare load factor tolerance and memory overhead.",
      status: "IN_REVIEW",
      version: 1,
      timesUsed: 0,
    },
    {
      courseId: cs201.id,
      courseOutcomeId: co3.id,
      topicId: topicGraphs.id,
      topicLabel: "Graphs",
      authorId: faculty.id,
      type: "LONG",
      text: "Compare BFS and DFS in terms of time and space on disconnected graphs.",
      marks: 8,
      bloomLevel: "Analyze",
      difficulty: "Medium",
      optionsJson: JSON.stringify([]),
      correctAnswer: "Outer loop over all vertices ensures all components are visited in O(V+E).",
      explanation: "Include outer unvisited loop.",
      status: "DRAFT",
      version: 2,
      timesUsed: 0,
    },
    {
      courseId: cs201.id,
      courseOutcomeId: co4.id,
      topicId: topicHeaps.id,
      topicLabel: "Heaps",
      authorId: facultyB.id,
      type: "LONG",
      text: "Justify the choice of a binary heap for an OS priority scheduler over a sorted array.",
      marks: 8,
      bloomLevel: "Evaluate",
      difficulty: "Hard",
      optionsJson: JSON.stringify([]),
      correctAnswer: "Binary heap provides O(log n) insert and extract-min vs O(n) insert in a sorted array.",
      explanation: "Evaluates amortized and worst-case scheduler throughput.",
      status: "REJECTED",
      version: 1,
      timesUsed: 0,
    },

    // CS305 & CS110 sample questions
    {
      courseId: cs305.id,
      courseOutcomeId: dbCo2.id,
      topicId: topicSql.id,
      topicLabel: "Normalization",
      authorId: faculty.id,
      type: "MCQ",
      text: "A relation R is in BCNF if and only if for every non-trivial functional dependency X -> Y:",
      marks: 1,
      bloomLevel: "Remember",
      difficulty: "Easy",
      optionsJson: JSON.stringify([
        "X is a superkey of R",
        "Y is a prime attribute",
        "X is a foreign key",
        "R has no multivalued dependencies",
      ]),
      correctAnswer: "0",
      explanation: "BCNF requires every determinant X in a non-trivial FD to be a superkey.",
      status: "APPROVED",
      timesUsed: 0,
    },
    {
      courseId: cs110.id,
      courseOutcomeId: pgCo1.id,
      topicId: topicLoops.id,
      topicLabel: "Recursion",
      authorId: facultyB.id,
      type: "MCQ",
      text: "What happens if a recursive function lacks a reachable base case?",
      marks: 1,
      bloomLevel: "Understand",
      difficulty: "Easy",
      optionsJson: JSON.stringify([
        "It returns 0 automatically",
        "It causes infinite recursion and stack overflow",
        "The compiler converts it to a loop",
        "It executes exactly once",
      ]),
      correctAnswer: "1",
      explanation: "Without a terminating base case, call stack frames accumulate until stack overflow.",
      status: "APPROVED",
      timesUsed: 0,
    },
  ];

  const createdQuestions = [];
  for (const q of questionSeeds) {
    const created = await prisma.question.create({ data: q });
    createdQuestions.push(created);
  }

  // Add version history & moderation comments for the IN_REVIEW cycle detection item
  const reviewCycleQ = createdQuestions.find(
    (q) => q.status === "IN_REVIEW" && q.type === "CODE"
  );
  if (reviewCycleQ) {
    await prisma.questionVersion.createMany({
      data: [
        {
          questionId: reviewCycleQ.id,
          version: 1,
          text: "Write a function has_cycle(graph) to detect cycles in a graph.",
          bloomLevel: "Create",
          difficulty: "Hard",
          explanation: "Initial draft without directed graph clarification.",
          editedById: faculty.id,
          changeSummary: "v1 created",
        },
        {
          questionId: reviewCycleQ.id,
          version: 2,
          text: "Write a function has_cycle(graph) that returns True if the directed graph contains a cycle.",
          bloomLevel: "Create",
          difficulty: "Hard",
          explanation: "Moderator clarified directed graph requirement.",
          editedById: moderator.id,
          changeSummary: "v2 edited by moderator",
        },
        {
          questionId: reviewCycleQ.id,
          version: 3,
          text: reviewCycleQ.text,
          bloomLevel: "Create",
          difficulty: "Hard",
          explanation: reviewCycleQ.explanation,
          editedById: faculty.id,
          changeSummary: "v3 resubmitted",
        },
      ],
    });
    await prisma.moderationComment.create({
      data: {
        questionId: reviewCycleQ.id,
        reviewerId: moderator.id,
        action: "REQUEST_CHANGES",
        comment: "Difficulty looks Medium. Please add a test case for an empty graph.",
        tagChecksJson: JSON.stringify({
          co: true,
          bloom: true,
          difficulty: false,
          topic: true,
        }),
      },
    });
  }

  // 4. Blueprint (Mid Semester CS201)
  const midSemBlueprint = await prisma.blueprint.create({
    data: {
      title: "Mid Semester",
      courseId: cs201.id,
      createdById: faculty.id,
      totalMarks: 50,
      durationMinutes: 90,
      isTemplate: true,
      optionsJson: JSON.stringify({
        createSetsABC: true,
        avoidLastTwoExams: true,
        shuffleOrder: false,
        includeAnswerKey: true,
      }),
      rows: {
        create: [
          {
            courseOutcomeId: co1.id,
            bloomLevel: "Remember",
            difficulty: "Easy",
            questionType: "MCQ",
            quantity: 5,
            marksEach: 1,
          },
          {
            courseOutcomeId: co2.id,
            bloomLevel: "Apply",
            difficulty: "Medium",
            questionType: "SHORT",
            quantity: 4,
            marksEach: 3,
          },
          {
            courseOutcomeId: co3.id,
            bloomLevel: "Analyze",
            difficulty: "Medium",
            questionType: "LONG",
            quantity: 2,
            marksEach: 8,
          },
          {
            courseOutcomeId: co4.id,
            bloomLevel: "Create",
            difficulty: "Hard",
            questionType: "CODE",
            quantity: 1,
            marksEach: 10,
          },
        ],
      },
    },
  });

  // 5. Generated Papers (Set A, Set B, Set C)
  const approvedCo1Mcqs = createdQuestions.filter(
    (q) => q.courseOutcomeId === co1.id && q.type === "MCQ" && q.status === "APPROVED"
  );
  const approvedCo2Shorts = createdQuestions.filter(
    (q) => q.courseOutcomeId === co2.id && q.type === "SHORT" && q.status === "APPROVED"
  );
  const approvedCo3Longs = createdQuestions.filter(
    (q) => q.courseOutcomeId === co3.id && q.type === "LONG" && q.status === "APPROVED"
  );
  const approvedCo4Code = createdQuestions.filter(
    (q) => q.courseOutcomeId === co4.id && q.type === "CODE" && q.status === "APPROVED"
  );
  const approvedCo4Mcq = createdQuestions.find(
    (q) => q.courseOutcomeId === co4.id && q.type === "MCQ" && q.status === "APPROVED"
  );

  // Build Set A (Approved for completed Mid Semester exam & also draft Set B/C for Paper Preview demo)
  const setASelected = [
    ...approvedCo1Mcqs.slice(0, 5),
    ...approvedCo2Shorts.slice(0, 4),
    ...approvedCo3Longs.slice(0, 2),
    ...(approvedCo4Mcq ? [approvedCo4Mcq] : []),
    ...approvedCo4Code.slice(0, 1),
  ];

  const groupKey = "cs201-midsem-2026";
  const paperSetA = await prisma.examPaper.create({
    data: {
      blueprintId: midSemBlueprint.id,
      courseId: cs201.id,
      title: "Mid Semester Examination",
      setLabel: "Set A",
      groupKey,
      totalMarks: 50,
      durationMinutes: 90,
      status: "APPROVED",
      createdById: faculty.id,
      hodApprovedById: hod.id,
      hodComment: "Balanced across CO1-CO4. Approved for Mid Semester delivery.",
      questions: {
        create: setASelected.map((q, idx) => ({
          questionId: q.id,
          orderIndex: idx + 1,
          marks: q.marks,
        })),
      },
    },
  });

  // Draft Set B waiting for HoD review (demonstrates Paper Preview & Approval workflow)
  const paperSetB = await prisma.examPaper.create({
    data: {
      blueprintId: midSemBlueprint.id,
      courseId: cs201.id,
      title: "Mid Semester Examination (Alternate)",
      setLabel: "Set B",
      groupKey: "cs201-midsem-alt-2026",
      totalMarks: 43,
      durationMinutes: 90,
      status: "PENDING_HOD",
      createdById: faculty.id,
      questions: {
        create: [
          ...approvedCo1Mcqs.slice(0, 5),
          ...approvedCo2Shorts.slice(0, 4),
          ...approvedCo3Longs.slice(0, 2),
          ...approvedCo4Code.slice(0, 1),
        ].map((q, idx) => ({
          questionId: q.id,
          orderIndex: idx + 1,
          marks: q.marks,
        })),
      },
    },
  });

  // 6. Assessments (1 Live/Scheduled for Student to take right now + 1 Completed with results & item analysis + upcoming CS305 & CS110)
  const completedAssessment = await prisma.assessment.create({
    data: {
      title: "CS201 Mid Semester (Evaluated)",
      courseId: cs201.id,
      paperId: paperSetA.id,
      scheduledAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
      durationMinutes: 90,
      status: "COMPLETED",
      shufflePerStudent: false,
      releaseAnswers: true,
      createdById: faculty.id,
    },
  });

  const liveAssessment = await prisma.assessment.create({
    data: {
      title: "Mid Semester",
      courseId: cs201.id,
      paperId: paperSetA.id,
      scheduledAt: new Date("2026-12-12T10:00:00+05:30"),
      durationMinutes: 90,
      status: "SCHEDULED",
      shufflePerStudent: true,
      releaseAnswers: true,
      createdById: faculty.id,
    },
  });

  await prisma.assessment.create({
    data: {
      title: "Unit Test 3",
      courseId: cs305.id,
      scheduledAt: new Date("2026-12-15T14:00:00+05:30"),
      durationMinutes: 60,
      status: "PAPER_PENDING",
      createdById: faculty.id,
    },
  });

  await prisma.assessment.create({
    data: {
      title: "Quiz 2",
      courseId: cs110.id,
      scheduledAt: new Date("2026-12-18T09:00:00+05:30"),
      durationMinutes: 30,
      status: "DRAFT",
      createdById: facultyB.id,
    },
  });

  // 7. Seed realistic student attempts on completedAssessment so Results & Item Analysis work with real DB math!
  const allStudents = [student1, ...extraStudents];
  const scoreProfiles = [
    // student1 (Aryan): 38/44 (~86% -> scaled nicely, strong CO1/CO2/CO3, weaker CO4)
    { mcqRight: [true, true, true, true, true], co4McqChoice: "1", shortFrac: [0.85, 1, 0.85, 0.67], longFrac: [0.85, 0.8], codeFrac: 0.5 },
    { mcqRight: [true, true, true, true, false], co4McqChoice: "1", shortFrac: [1, 1, 1, 1], longFrac: [0.9, 0.85], codeFrac: 0.9 },
    { mcqRight: [true, true, true, false, true], co4McqChoice: "0", shortFrac: [0.9, 0.8, 0.9, 0.8], longFrac: [0.85, 0.75], codeFrac: 0.8 },
    { mcqRight: [true, true, false, true, true], co4McqChoice: "1", shortFrac: [0.7, 0.7, 0.67, 0.7], longFrac: [0.65, 0.6], codeFrac: 0.5 },
    { mcqRight: [true, false, true, true, false], co4McqChoice: "2", shortFrac: [0.67, 0.5, 0.67, 0.33], longFrac: [0.5, 0.5], codeFrac: 0.4 },
    { mcqRight: [true, false, false, true, false], co4McqChoice: "0", shortFrac: [0.33, 0.5, 0.33, 0.33], longFrac: [0.4, 0.35], codeFrac: 0.2 },
    { mcqRight: [true, true, false, false, false], co4McqChoice: "2", shortFrac: [0.33, 0.33, 0.33, 0.0], longFrac: [0.35, 0.25], codeFrac: 0.0 },
    { mcqRight: [false, false, false, false, true], co4McqChoice: "3", shortFrac: [0.0, 0.33, 0.0, 0.0], longFrac: [0.25, 0.2], codeFrac: 0.0 },
  ];

  for (let sIdx = 0; sIdx < allStudents.length; sIdx++) {
    const stu = allStudents[sIdx];
    const prof = scoreProfiles[sIdx] || scoreProfiles[3];
    let totalScore = 0;
    let maxScore = 0;
    const answerCreates = [];

    let mcqCounter = 0;
    let shortCounter = 0;
    let longCounter = 0;

    for (const q of setASelected) {
      maxScore += q.marks;
      if (q.type === "MCQ") {
        let isCorrect = false;
        let selectedOption = q.correctAnswer;
        if (q.courseOutcomeId === co4.id) {
          selectedOption = prof.co4McqChoice;
          isCorrect = selectedOption === q.correctAnswer;
        } else {
          isCorrect = prof.mcqRight[mcqCounter % prof.mcqRight.length];
          selectedOption = isCorrect
            ? q.correctAnswer
            : String((Number(q.correctAnswer) + 1) % 4);
          mcqCounter++;
        }
        const earned = isCorrect ? q.marks : 0;
        totalScore += earned;
        answerCreates.push({
          questionId: q.id,
          selectedOption,
          isVisited: true,
          autoScore: earned,
          manualScore: earned,
          maxMarks: q.marks,
          isCorrect,
        });
      } else if (q.type === "SHORT") {
        const frac = prof.shortFrac[shortCounter % prof.shortFrac.length];
        shortCounter++;
        const earned = Math.round(q.marks * frac * 2) / 2;
        totalScore += earned;
        answerCreates.push({
          questionId: q.id,
          responseText: "Step-by-step AVL/tree trace provided by student.",
          isVisited: true,
          autoScore: null,
          manualScore: earned,
          maxMarks: q.marks,
          isCorrect: earned >= q.marks * 0.6,
          feedback: earned === q.marks ? "Complete trace." : "Minor rotation step omitted.",
        });
      } else if (q.type === "LONG") {
        const frac = prof.longFrac[longCounter % prof.longFrac.length];
        longCounter++;
        const earned = Math.round(q.marks * frac * 2) / 2;
        totalScore += earned;
        answerCreates.push({
          questionId: q.id,
          responseText: "Detailed algorithmic comparison with time and space complexity.",
          isVisited: true,
          autoScore: null,
          manualScore: earned,
          maxMarks: q.marks,
          isCorrect: earned >= q.marks * 0.6,
          feedback: "Good asymptotic comparison.",
        });
      } else if (q.type === "CODE") {
        const earned = Math.round(q.marks * prof.codeFrac);
        totalScore += earned;
        const passed = Math.round(4 * prof.codeFrac);
        answerCreates.push({
          questionId: q.id,
          codeText: "def has_cycle(graph):\n    visited, stack = set(), set()\n    return True",
          testResultsJson: JSON.stringify([
            { name: "Test 1", passed: passed >= 1 },
            { name: "Test 2", passed: passed >= 2 },
            { name: "Test 3", passed: passed >= 3 },
            { name: "Test 4", passed: passed >= 4 },
          ]),
          isVisited: true,
          autoScore: earned,
          manualScore: earned,
          maxMarks: q.marks,
          isCorrect: earned >= q.marks * 0.6,
        });
      }
    }

    await prisma.assessmentAttempt.create({
      data: {
        assessmentId: completedAssessment.id,
        studentId: stu.id,
        assignedSet: "Set A",
        status: "EVALUATED",
        startedAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
        submittedAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000 + 75 * 60 * 1000),
        totalScore,
        maxScore,
        tabSwitchCount: sIdx === 6 ? 2 : 0,
        answers: {
          create: answerCreates,
        },
      },
    });
  }

  // 8. System settings & Audit logs
  await prisma.systemSetting.createMany({
    data: [
      {
        key: "bloom_levels",
        valueJson: JSON.stringify([
          { level: "Remember", weight: 1, description: "Recall facts and basic concepts" },
          { level: "Understand", weight: 2, description: "Explain ideas or concepts" },
          { level: "Apply", weight: 3, description: "Use information in new situations" },
          { level: "Analyze", weight: 4, description: "Draw connections among ideas" },
          { level: "Evaluate", weight: 5, description: "Justify a stand or decision" },
          { level: "Create", weight: 6, description: "Produce new or original work" },
        ]),
      },
      {
        key: "difficulty_scales",
        valueJson: JSON.stringify([
          { label: "Easy", targetSuccessMin: 0.7, targetSuccessMax: 0.9 },
          { label: "Medium", targetSuccessMin: 0.4, targetSuccessMax: 0.69 },
          { label: "Hard", targetSuccessMin: 0.15, targetSuccessMax: 0.39 },
        ]),
      },
    ],
  });

  await prisma.auditLog.createMany({
    data: [
      {
        actorId: moderator.id,
        actorName: moderator.name,
        actorRole: "MODERATOR",
        action: "APPROVED_BATCH",
        entityType: "Question",
        details: "Approved 12 questions for CS201 Data Structures",
      },
      {
        actorId: moderator.id,
        actorName: moderator.name,
        actorRole: "MODERATOR",
        action: "REQUESTED_CHANGES",
        entityType: "Question",
        entityId: reviewCycleQ ? reviewCycleQ.id : "",
        details: '"Cycle detection" needs a new test case for empty graph',
      },
      {
        actorId: faculty.id,
        actorName: faculty.name,
        actorRole: "FACULTY",
        action: "GENERATED_PAPER",
        entityType: "ExamPaper",
        entityId: paperSetB.id,
        details: "Set B generated for CS201 Mid Sem",
      },
      {
        actorId: hod.id,
        actorName: hod.name,
        actorRole: "HOD",
        action: "APPROVED_PAPER",
        entityType: "ExamPaper",
        entityId: paperSetA.id,
        details: "Approved Set A for CS201 Mid Semester Examination",
      },
      {
        actorId: admin.id,
        actorName: admin.name,
        actorRole: "ADMIN",
        action: "SCHEDULED_ASSESSMENT",
        entityType: "Assessment",
        entityId: liveAssessment.id,
        details: "Scheduled CS201 Mid Semester assessment",
      },
    ],
  });

  console.log("Seed completed successfully.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
