import { useState } from 'react';
import { KennyLogo } from './KennyLogo';

interface AboutScreenProps {
  onNotify: (msg: string) => void;
}

const TEAM_MEMBERS = [
  {
    name: 'C-jay Lavapie',
    handle: 'EruzaDev',
    initials: 'CL',
    badge: 'Lead Engineer',
    badgeClass: 'bg-primary-fixed/50 text-on-primary-fixed-variant',
    role: 'Fullstack, Robotics, ML, Embedded & Systems Integrator',
    skills: [
      'Fullstack Developer',
      'API Designer',
      'Network Engineer',
      'Machine Learning Engineer',
      'Robotics Engineer',
      'CAD Specialist',
      'IoT Specialist',
      'Computer Vision Engineer',
      'Embedded Systems Engineer',
      'Power Systems Engineer',
      'Simulation Engineer',
      'Hardware Integration Engineer',
      'Systems Integrator',
      'Technical Writer/Researcher',
    ],
    avatar: '/team/c-jay.jpg',
    githubUrl: 'https://github.com/EruzaDev',
  },
  {
    name: 'John Patrick D. Panoy',
    handle: 'johnpatrick1518',
    initials: 'JP',
    badge: 'UI/UX & 3D',
    badgeClass: 'bg-surface-container-high text-on-surface-variant',
    role: 'UI & UX, 3D Model, QA & Assistant Robotics',
    skills: [
      'Documentation Writer',
      'Logistics',
      'QA Tester',
      'UI & UX Designer',
      'Assistant Robotics Engineer',
      'Product Designer',
      '3D Model Designer',
    ],
    avatar: '/team/patrick.jpg',
    githubUrl: 'https://github.com/johnpatrick1518',
  },
  {
    name: 'Arabella Bayta',
    handle: 'arabyte-src',
    initials: 'AB',
    badge: 'Project Head',
    badgeClass: 'bg-secondary-fixed text-on-secondary-fixed-variant',
    role: 'Project Head, UI & UX, 3D Model & QA',
    skills: [
      'Project Head',
      'Documentation Writer',
      'QA Tester',
      'UI & UX Designer',
      '3D Model Designer',
      'Assistant Robotics Engineer',
      'Product Designer',
    ],
    avatar: '/team/arabella.jpg',
    githubUrl: 'https://github.com/arabyte-src',
  },
  {
    name: 'Jasmin Francisco',
    handle: 'jasscs',
    initials: 'JF',
    badge: 'Product & QA',
    badgeClass: 'bg-primary-fixed/40 text-on-primary-fixed-variant',
    role: 'Product Design, UI & UX, QA & Logistics',
    skills: [
      'Documentation Writer',
      'Logistics',
      'QA Tester',
      'UI & UX Designer',
      'Assistant Robotics Engineer',
      'Product Designer',
    ],
    avatar: '/team/jasmin.jpg',
    githubUrl: 'https://github.com/jasscs',
  },
];

export function AboutScreen({ onNotify }: AboutScreenProps) {
  const [failedAvatars, setFailedAvatars] = useState<Record<string, boolean>>({});

  return (
    <div className="flex flex-col w-full max-w-md mx-auto px-margin gap-6">
      {/* Project Showcase Banner */}
      <section className="relative w-full rounded-2xl bg-surface-container p-4 shadow-sm overflow-hidden flex flex-col gap-2.5">
        <div className="absolute -right-12 -top-12 w-44 h-44 rounded-full bg-primary-fixed/35 blur-2xl pointer-events-none" />
        <div className="flex items-center justify-between z-10">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-surface-container-lowest text-on-surface text-[11px] font-semibold shadow-sm">
            <span className="w-1.5 h-1.5 rounded-full bg-primary-container" />
            v1.0.0 Engineering Build
          </span>
          <span className="text-[11px] text-on-surface-variant font-bold uppercase tracking-wider">
            Project ID: KNY-704
          </span>
        </div>

        <div className="z-10 mt-1 flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-surface-container-lowest shadow-sm flex items-center justify-center shrink-0">
            <KennyLogo className="w-9 h-9" />
          </div>
          <div className="min-w-0">
            <h1 className="text-[24px] leading-[32px] text-on-surface tracking-tight font-extrabold">
              KENNY
            </h1>
            <p className="text-[14px] leading-[20px] text-on-surface-variant mt-0.5">
              Autonomous waste collection robot.
            </p>
          </div>
        </div>

        <div className="z-10 grid grid-cols-3 gap-2 pt-1 mt-1">
          <div className="p-2.5 rounded-xl bg-surface-container-lowest shadow-sm flex flex-col items-center text-center">
            <span className="material-symbols-outlined material-symbols-filled text-primary text-[20px] mb-0.5">
              sensors
            </span>
            <span className="text-[11px] text-on-surface font-bold">360° LiDAR</span>
            <span className="text-[10px] text-outline">Realtime SLAM</span>
          </div>
          <div className="p-2.5 rounded-xl bg-surface-container-lowest shadow-sm flex flex-col items-center text-center">
            <span className="material-symbols-outlined material-symbols-filled text-primary text-[20px] mb-0.5">
              speed
            </span>
            <span className="text-[11px] text-on-surface font-bold">&lt; 12ms Latency</span>
            <span className="text-[10px] text-outline">Direct WS Pipe</span>
          </div>
          <div className="p-2.5 rounded-xl bg-surface-container-lowest shadow-sm flex flex-col items-center text-center">
            <span className="material-symbols-outlined material-symbols-filled text-primary text-[20px] mb-0.5">
              eco
            </span>
            <span className="text-[11px] text-on-surface font-bold">Kinetic Living</span>
            <span className="text-[10px] text-outline">Zero-Touch Ops</span>
          </div>
        </div>
      </section>

      {/* Team Einsteinium Profiles */}
      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between px-1">
          <div>
            <h2 className="text-[20px] leading-[28px] text-on-surface font-bold">
              Team Einsteinium
            </h2>
            <p className="text-[12px] font-semibold text-on-surface-variant">
              Built by Hardware &amp; Robotics Software Architects
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-surface-container-high text-on-surface-variant text-[11px] font-bold shrink-0">
            {TEAM_MEMBERS.length} Members
          </span>
        </div>

        {TEAM_MEMBERS.map((member) => (
          <div
            key={member.handle}
            className="w-full bg-surface-container-lowest rounded-2xl p-4 shadow-kh-card border border-slate-200/60 flex flex-col gap-3"
          >
            <div className="flex items-start gap-3">
              <div className="relative w-14 h-14 rounded-full overflow-hidden shrink-0 shadow-sm bg-surface-container flex items-center justify-center">
                {!failedAvatars[member.handle] ? (
                  <img
                    className="w-full h-full object-cover"
                    alt={`Portrait of ${member.name}`}
                    src={member.avatar}
                    onError={() =>
                      setFailedAvatars((prev) => ({ ...prev, [member.handle]: true }))
                    }
                  />
                ) : (
                  <span className="text-[16px] font-extrabold text-primary">{member.initials}</span>
                )}
                <span className="absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full bg-primary-container ring-2 ring-surface-container-lowest" />
              </div>

              <div className="flex flex-col min-w-0 flex-1 gap-1">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-[15px] leading-snug text-on-surface font-bold break-words">
                    {member.name}
                  </h3>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${member.badgeClass}`}
                  >
                    {member.badge}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <a
                    href={member.githubUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => onNotify(`Opening github.com/${member.handle}`)}
                    className="text-[11px] font-mono text-primary hover:underline truncate"
                  >
                    github.com/{member.handle}
                  </a>
                  <a
                    href={member.githubUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => onNotify(`Opening @${member.handle} on GitHub`)}
                    title={`GitHub: @${member.handle}`}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-surface-container hover:bg-surface-container-high transition-colors text-on-surface text-[10px] font-bold shrink-0"
                  >
                    <span className="material-symbols-outlined text-[13px] text-primary">
                      terminal
                    </span>
                    <span>GitHub</span>
                  </a>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {member.skills.map((skill) => (
                <span
                  key={skill}
                  className="px-2 py-0.5 rounded-md bg-surface-container text-on-surface-variant text-[10.5px] font-semibold"
                >
                  {skill}
                </span>
              ))}
            </div>
          </div>
        ))}
      </section>

      {/* Footer */}
      <footer className="pt-1 flex flex-col items-center justify-center gap-1 text-center">
        <p className="text-[11px] text-outline">
          Team Einsteinium • KENNY Autonomous Waste Collection Robot
        </p>
      </footer>
    </div>
  );
}
