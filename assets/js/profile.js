// Everything personal on the site lives here: edit this file to change the
// bio, links or projects. The commands, files and completion read from it.
"use strict";

export const PROFILE = {
  handle: "rushhiii",
  user: "rushhiii",
  host: "browsercom",
  // The prompt, from the first version: `🗲@Browsercom$~SYSTEM~$rushhiii:~➤`.
  prompt: { lead: "🗲@Browsercom$~SYSTEM~$", user: "rushhiii", end: "➤" },

  email: "rushiofficial1205@gmail.com",

  bio: [
    "Hey, I'm Rushi!",
    "I'm a CS student at TMU, building smart tools, widgets, and personal automations.",
    "I value clean, functional design.",
    "Passionate about automation, UX-focused coding, and creative side projects.",
    "Currently learning C, C++, and exploring UNIX systems.",
  ],

  // A profile with an empty url stays hidden until it gets one.
  socials: [
    { id: "github", label: "GitHub", handle: "github/rushhiii", url: "https://github.com/rushhiii/" },
    { id: "instagram", label: "Instagram", handle: "instagram/@the.tirth12", url: "https://www.instagram.com/the.tirth12" },
    { id: "linkedin", label: "LinkedIn", handle: "linkedin/in/rushhiii", url: "https://www.linkedin.com/in/rushhiii/" },
    { id: "youtube", label: "YouTube", handle: "", url: "" },
    { id: "twitter", label: "X (Twitter)", handle: "", url: "", aliases: ["x"] },
  ],

  projectsNote: [
    "Most of my GitHub projects are hobby projects; the heavier real-time work is confidential.",
  ],

  projects: [
    {
      id: "bashfolio",
      name: "Bashfolio",
      summary: "This site: a terminal you can type into, in plain HTML, CSS and JavaScript.",
      url: "https://github.com/rushhiii/bashfolio",
    },
    {
      id: "whatsapp-automation",
      name: "WhatsApp Automation",
      summary: "WhatsApp and other automations.",
      url: "https://github.com/rushhiii/Automations",
    },
    {
      id: "yehoarc",
      name: "YehoArc",
      summary: "Projects in Microsoft .NET.",
      url: "https://github.com/rushhiii/Microsoft-.Net",
    },
    {
      id: "web-development",
      name: "Web Development",
      summary: "Web development projects.",
      url: "https://github.com/rushhiii/Web-Development",
    },
    {
      id: "artificial-intelligence",
      name: "Artificial Intelligence",
      summary: "Artificial intelligence projects.",
      url: "https://github.com/rushhiii/Artificial-Intelligence",
    },
  ],

  // The `secret` command's password. The browser console gives it away.
  secret: "whatdidyouthinkitwasbruh!",
};
