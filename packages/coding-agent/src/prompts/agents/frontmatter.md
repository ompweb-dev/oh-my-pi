---
name: {{ name | tojson }}
description: {{ description | tojson }}
{% if spawns %}spawns: {{ spawns | tojson }}{% endif %}
{% if model %}model: {{ model | tojson }}{% endif %}
{% if thinkingLevel %}thinking-level: {{ thinkingLevel | tojson }}{% endif %}
{% if blocking %}blocking: true{% endif %}
{% if prewalk %}prewalk: {{ prewalk | tojson }}{% endif %}
{% if advisor %}advisor: {{ advisor | tojson }}{% endif %}
{% if autoloadSkills %}autoloadSkills: {{ autoloadSkills | tojson }}{% endif %}
{% if skills is defined %}skills: {{ skills | tojson }}{% endif %}
{% if hideSkills %}hideSkills: {{ hideSkills | tojson }}{% endif %}
{% if unhideSkills %}unhideSkills: {{ unhideSkills | tojson }}{% endif %}
---
{{ body }}
