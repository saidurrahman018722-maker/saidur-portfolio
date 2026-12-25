export const LABS = [
  {
    slug: 'kafka-microservices-lab',
    id: 'LAB 01',
    repoTag: 'saidurrahman018722-maker/Learning-Kafka',
    eyebrow: 'Lab 01 · Distributed Systems Starter',
    title: 'Kafka Microservices Blueprint',
    subtitle: 'Six decoupled commerce services wired over Apache Kafka topics',
    status: 'Open source',
    repoUrl: 'https://github.com/saidurrahman018722-maker/Learning-Kafka',
    description:
      'A hands-on multi-service playground covering order, payment, inventory, email, user, and analytics services communicating over asynchronous Kafka event streams.',
    tags: ['Apache Kafka', 'Node.js', 'TypeScript', 'PL/pgSQL', 'Pub/Sub'],
    why: 'Understanding event-driven architecture requires more than hello-world producer scripts. This lab models real domain boundaries—so you can watch orders fan out cleanly to payment, inventory, email, and analytics without coupling.',
    whatYouGet: [
      { num: '01', title: 'Six Service Folders', body: 'Cleanly separated order, payment, inventory, email, user, and analytics service boundaries.' },
      { num: '02', title: 'Shared Broker Layer', body: 'Centralized kafka/ setup makes topic naming and consumer group wiring transparent.' },
      { num: '03', title: 'Relational SQL Examples', body: 'PL/pgSQL scripts pair nicely with Node/TypeScript services for durable persistence patterns.' },
      { num: '04', title: 'Zero Framework Bloat', body: 'Readable service code designed to fork, break, and extend while learning distributed systems.' },
    ],
    variant: 'kafka',
  },
  {
    slug: 'python-ml-lab',
    id: 'LAB 02',
    repoTag: 'saidurrahman018722-maker/Python-Projects',
    eyebrow: 'Lab 02 · Python & ML Foundations',
    title: 'Python & AI Experiments',
    subtitle: 'Structured exercises, beginner AI builds, and standalone ML model scripts',
    status: 'Open source',
    repoUrl: 'https://github.com/saidurrahman018722-maker/Python-Projects',
    description:
      'An evolving collection of Python exercises, machine learning model prototypes, and beginner-to-intermediate AI scripts that feed into my deployed computer vision web apps.',
    tags: ['Python', 'Machine Learning', 'AI Prototypes', 'Data Prep'],
    why: 'Every deployed web AI system starts with small, fast experiments. Keeping model experiments, data exercises, and clean Python utilities in one sandbox makes iterating toward production APIs effortless.',
    whatYouGet: [
      { num: '01', title: 'ML Model Prototypes', body: 'Dedicated ml_model/ experiments testing feature prep, training loops, and evaluation checks.' },
      { num: '02', title: 'Beginner AI Builds', body: 'Accessible starter scripts under projects_for_ai_beginner/ for rapid hands-on practice.' },
      { num: '03', title: 'Core Python Exercises', body: 'Sharpened algorithms and scripting fundamentals organized under excreses/ and starting/.' },
      { num: '04', title: 'Ready for FastAPI/PyTorch', body: 'Clean modular Python habits that translate directly into containerized ml_service/ backends.' },
    ],
    variant: 'python',
  },
];

export const getLabBySlug = (slug) => LABS.find((l) => l.slug === slug);
