# OpenClaw Swarm — Custom Skills

## web-research
Trigger: when asked to "research", "find info", "look up", "what is"
Action: route to researcher agent → WebSearch + WebFetch → structured brief

## code-task
Trigger: when asked to "write code", "build", "fix", "implement", "debug"
Action: route to coder agent → Read context → Write solution → Bash test

## data-analysis
Trigger: when given CSV/JSON/logs or asked to "analyze", "summarize data", "find patterns"
Action: route to analyst agent → parse → summarize → recommend

## write-content
Trigger: when asked to "write a doc", "draft", "create report", "compose email"
Action: route to writer agent → format → draft → return markdown

## full-pipeline
Trigger: when a task needs research + code + report (e.g. "build X based on Y research")
Action: commander routes: researcher → coder → writer → merge → deliver

## swarm-status
Trigger: "swarm status", "what agents are running", "show team"
Action: list all active agents, their current tasks, and resource usage
