export const highlights: Record<string, { summary: string; bullets: string[]; tags: string[]; metrics: Record<string, string> }> = {
  "amdocs-test-engineer": {
    summary: "Enterprise software validation, ML credit decisioning, test automation, and production reliability across AT&T's interconnected telecommunications systems.",
    metrics: { "ML validation test cases": "ML validation test cases", "Regression turnaround reduction": "Regression turnaround reduction", "Defects identified & triaged": "Defects identified & triaged" },
    bullets: [
      "Automated 40+ end-to-end regression scripts using Selenium and Amdocs' Ginger framework, reducing regression turnaround from 7–10 working days to 1–2 days.",
      "Supported 7 major releases through OSS/BSS integration testing, REST API validation, and SQL-based backend verification.",
      "Designed risk-based validation across 40+ end-to-end ML credit decisioning scenarios, contributing to a release with zero critical or high-severity production defects.",
    ],
    tags: ["ML Model Validation", "Test Automation", "Selenium", "OSS/BSS", "REST APIs", "SQL", "Splunk"],
  },
  "clemson-graduate-hourly": {
    summary: "Engineered automated ML evaluation pipelines, developed Python-based machine learning implementations, and maintained reproducible computing environments.",
    metrics: { "Grading turnaround reduction": "Grading turnaround reduction", "Fully automated notebooks": "Automated notebooks", "Initial-release technical incidents resolved": "Initial-release incidents resolved" },
    bullets: [
      "Reduced grading turnaround from an estimated 25–35 hours to 1–2 hours per assignment cohort through Python and nbgrader automation.",
      "Developed ML reference implementations and automated evaluation suites across 14 applied data science modules.",
      "Standardized grading for 60–70 students per semester across three semesters while improving evaluation reliability and optimizing compute-intensive workloads.",
    ],
    tags: ["Python", "scikit-learn", "nbgrader", "Automated Evaluation", "Docker", "Palmetto HPC"],
  },
  "clemson-volunteer-researcher": {
    summary: "Researching LLM agents for human behavior simulation, behavioral evaluation, and scalable inference systems.",
    metrics: {},
    bullets: [
      "Developing a modular multi-agent simulation framework inspired by Generative Agents and AgentSociety architectures.",
      "Designing LLM evaluation frameworks, behavioral benchmarks, controlled experiments, and statistical comparisons against human baselines.",
      "Implementing self-hosted LLM inference infrastructure using vLLM and LiteLLM, exploring efficient inference and model-agnostic routing.",
    ],
    tags: ["LLM Agents", "Agentic AI", "LLM Evals", "vLLM", "LiteLLM", "Python"],
  },
};
