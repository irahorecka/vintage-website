import { useEffect, useState } from 'react';
import starIcon from '../assets/star.svg';
import forkIcon from '../assets/repo-forked.svg';

// Shared constants for GitHub API calls and pinned-card count.
const GITHUB_API_BASE = 'https://api.github.com';
const PINNED_REPO_LIMIT = 6;
const CACHE_KEY = 'codingProjectsCache';

// Env list values are provided as comma-separated strings.
const parseCsv = (rawValue) =>
  (rawValue || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

// Canonical repo key used for dedupe across all API sources.
const getRepoId = (repo) =>
  typeof repo?.full_name === 'string' ? repo.full_name.toLowerCase() : null;

// Safe GitHub page URL used when API fields are missing/unavailable.
const getGitHubRepoLink = (repoFullName) =>
  `https://github.com/${repoFullName}`;

const loadCachedProjects = () => {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const cached = JSON.parse(raw);
    if (!cached?.timestamp) return null;
    return cached;
  } catch {
    return null;
  }
};

const saveCachedProjects = (projects, totalStars, totalForks) => {
  try {
    localStorage.setItem(
      CACHE_KEY,
      JSON.stringify({
        timestamp: Date.now(),
        projects,
        totalStars,
        totalForks,
      })
    );
  } catch {
    // Ignore storage errors (private mode, quota, etc).
  }
};

const appendRepoTotals = (repo, totals, seenRepoIds) => {
  const repoId = getRepoId(repo);
  // Keep totals idempotent across multiple sources (user repos, org repos, explicit repos).
  if (!repoId || seenRepoIds.has(repoId)) {
    return;
  }

  seenRepoIds.add(repoId);
  if (typeof repo.stargazers_count === 'number') {
    totals.stars += repo.stargazers_count;
  }
  if (typeof repo.forks_count === 'number') {
    totals.forks += repo.forks_count;
  }
};

const addReposToTotals = (repos, totals, seenRepoIds) => {
  repos.forEach((repo) => appendRepoTotals(repo, totals, seenRepoIds));
};

// Resolves to null when GitHub has no such resource. Any other failure
// (rate limit, outage, offline) throws, so partial data is never shown or cached.
const fetchGitHub = async (url) => {
  const response = await fetch(url);
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`GitHub API: ${response.status}`);
  return response.json();
};

// Pagination helper for GitHub list endpoints.
const fetchAllRepos = async (baseUrl) => {
  const repos = [];
  // Preserve existing query params when appending pagination.
  const separator = baseUrl.includes('?') ? '&' : '?';

  for (let page = 1; ; page += 1) {
    const pageRepos = await fetchGitHub(
      `${baseUrl}${separator}per_page=100&page=${page}`
    );
    repos.push(...(pageRepos || []));
    // Fewer than `per_page` items means this was the final page.
    if (!pageRepos || pageRepos.length < 100) return repos;
  }
};

const fetchRepoByFullName = (repoFullName) =>
  fetchGitHub(`${GITHUB_API_BASE}/repos/${repoFullName}`);

// Stable UI fallback for missing/inaccessible repositories.
const buildUnavailableProject = (repoFullName, description) => ({
  title: repoFullName,
  description,
  languages: [],
  link: getGitHubRepoLink(repoFullName),
});

// Convert a GitHub repo payload into the project card view-model.
const formatProjectCard = (repo, orgPrefixes) => {
  const owner = repo?.owner?.login || '';
  const isOrgRepo = orgPrefixes.has(owner.toLowerCase());
  const primaryLanguage = repo.language ? [repo.language] : [];
  const fullName =
    repo.full_name ||
    [repo?.owner?.login, repo?.name].filter(Boolean).join('/');

  return {
    title: isOrgRepo && fullName ? fullName : repo.name,
    description: repo.description || 'No description provided.',
    stars: repo.stargazers_count || 0,
    forks: repo.forks_count || 0,
    languages: primaryLanguage,
    link: repo.html_url || getGitHubRepoLink(fullName),
  };
};

// Index repositories by normalized "owner/repo" for quick lookups.
const buildRepoIndex = (repos) => {
  const index = new Map();
  repos.forEach((repo) => {
    const repoId = getRepoId(repo);
    if (repoId) {
      index.set(repoId, repo);
    }
  });
  return index;
};

const CodingProjects = () => {
  const [projects, setProjects] = useState([]);
  // Null until known, so that unknown totals are never reported as zero.
  const [totals, setTotals] = useState(null);

  useEffect(() => {
    // Read all repo inputs from env; first N entries are treated as pinned.
    const envRepos = parseCsv(import.meta.env.VITE_GITHUB_REPOS);
    const pinnedRepoNames = envRepos.slice(0, PINNED_REPO_LIMIT);
    const addlOrgs = parseCsv(import.meta.env.VITE_GITHUB_ORGS);
    const username = import.meta.env.VITE_GITHUB_USERNAME;
    // Keep org names normalized for display decisions.
    const orgPrefixes = new Set(addlOrgs.map((org) => org.toLowerCase()));

    const fetchRepos = async () => {
      const cached = loadCachedProjects();
      if (cached) {
        setProjects(cached.projects || []);
        setTotals({
          stars: cached.totalStars || 0,
          forks: cached.totalForks || 0,
        });
      }

      try {
        // Fetch user and org repositories once; reuse this data for cards and totals.
        const repoLists = await Promise.all([
          ...(username
            ? [fetchAllRepos(`${GITHUB_API_BASE}/users/${username}/repos`)]
            : []),
          ...addlOrgs.map((org) =>
            fetchAllRepos(`${GITHUB_API_BASE}/orgs/${org}/repos?type=public`)
          ),
        ]);
        const knownRepos = repoLists.flat();
        const repoIndex = buildRepoIndex(knownRepos);

        // For env repos outside username/org lists, fetch only the missing ones.
        const missingEnvRepos = (
          await Promise.all(
            envRepos
              .filter((name) => !repoIndex.has(name.toLowerCase()))
              .map(fetchRepoByFullName)
          )
        ).filter(Boolean);
        buildRepoIndex(missingEnvRepos).forEach((repo, repoId) =>
          repoIndex.set(repoId, repo)
        );

        // Render pinned cards in env order, using unavailable placeholders when missing.
        const pinnedProjects = pinnedRepoNames.map((repoFullName) => {
          const repo = repoIndex.get(repoFullName.toLowerCase());
          return repo
            ? formatProjectCard(repo, orgPrefixes)
            : buildUnavailableProject(
                repoFullName,
                'Unavailable (private or not found).'
              );
        });

        const freshTotals = { stars: 0, forks: 0 };
        // Shared dedupe set prevents double-counting the same repo from different endpoints.
        addReposToTotals(
          [...knownRepos, ...missingEnvRepos],
          freshTotals,
          new Set()
        );

        setProjects(pinnedProjects);
        setTotals(freshTotals);
        saveCachedProjects(
          pinnedProjects,
          freshTotals.stars,
          freshTotals.forks
        );
      } catch (error) {
        console.error('Error fetching pinned repos:', error);
        if (!cached) {
          setProjects(
            pinnedRepoNames.map((repoFullName) =>
              buildUnavailableProject(
                repoFullName,
                'Details are unavailable right now.'
              )
            )
          );
        }
      }
    };

    fetchRepos();
  }, []);

  return (
    <div className="coding-projects-container">
      <div className="section-header">
        <h2>Coding Projects</h2>
      </div>
      <div className="projects-text">
        <p>
          These are some of my coding projects, ranging from API wrappers to
          desktop GUI applications.{' '}
          {totals &&
            `These projects have received ${totals.stars} GitHub stars and ${totals.forks} forks combined. `}
          Check out my{' '}
          <a
            href="https://github.com/irahorecka"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="GitHub profile"
          >
            GitHub
          </a>{' '}
          or click through to learn more about each.
        </p>
      </div>
      {/* Projects Grid */}
      <div className="project-grid">
        {projects.map((project, index) => (
          <a
            href={project.link}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${project.title}`}
            className="project-card"
            key={index}
          >
            <h3 className="project-title">{project.title}</h3>
            <p className="project-description">{project.description}</p>
            <div className="project-stats">
              {project.stars != null && (
                <span className="stat">
                  <img src={starIcon} alt="Stars" className="stat-icon" />{' '}
                  {project.stars}
                </span>
              )}
              {project.forks != null && (
                <span className="stat">
                  <img src={forkIcon} alt="Forks" className="stat-icon" />{' '}
                  {project.forks}
                </span>
              )}
              <span className="languages">
                {project.languages.join(', ')} {/* Display top languages */}
              </span>
            </div>
          </a>
        ))}
      </div>
    </div>
  );
};

export default CodingProjects;
