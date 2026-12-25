// WeeklyPicksPage.jsx
import React, { useEffect, useMemo, useState } from "react";
import { supabase } from "../supabaseClient";
import WarningModal from "../components/WarningModal";
import PageHeader from "@/components/PageHeader";

/** Local confirmation modal (keeps your WarningModal for warnings only) */
function ConfirmationModal({ isOpen, message, onClose }) {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-white rounded-2xl shadow-lg max-w-md w-full p-6 space-y-4">
        <h2 className="text-xl font-bold text-green-600">Picks Submitted</h2>
        <p className="text-gray-700">{message}</p>
        <button
          className="mt-2 w-full bg-green-500 text-white font-semibold py-2 rounded-xl hover:bg-green-600 active:bg-green-700 transition"
          onClick={onClose}
        >
          OK
        </button>
      </div>
    </div>
  );
}

export default function WeeklyPicksPage() {
  
  // Core selection state (unchanged)
  const [selectedTeams, setSelectedTeams] = useState({});
  const [sliderOn, setSliderOn] = useState({});
  const [pointSpreadSelection, setPointSpreadSelection] = useState({});

  // Three submission locks
  const [submittedFirst, setSubmittedFirst] = useState(false);
    // Track each first-stage group's submission separately
  const [submittedFirstGroups, setSubmittedFirstGroups] = useState([]);
  const [submittedSecondGroups, setSubmittedSecondGroups] = useState([]);
  const [submittedInternational, setSubmittedInternational] = useState(false);
  const [submittedSecond, setSubmittedSecond] = useState(false);

  // Three countdown strings
  const [timeFirst, setTimeFirst] = useState(null);
  const [timeInternational, setTimeInternational] = useState(null);
  const [timeSecond, setTimeSecond] = useState(null);
  const [gameCountdowns, setGameCountdowns] = useState({});

  // Survivor
  const [survivorPick, setSurvivorPick] = useState("");
  const [survivorLost, setSurvivorLost] = useState(false);
  const [pickedTeams, setPickedTeams] = useState([]);
  const [survivorPicks, setSurvivorPicks] = useState([]);


  // Auth user
  const [user, setUser] = useState(null);

  // Modals
  const [warnOpen, setWarnOpen] = useState(false);
  const [warnMessages, setWarnMessages] = useState([]);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmMsg, setConfirmMsg] = useState("");

  // Weeks & games
  const [currentWeek, setCurrentWeek] = useState(null);
  const [games, setGames] = useState([]);
  const [allTeams, setAllTeams] = useState([]);
  const [activeSeason, setActiveSeason] = useState(null);
  const [activeWeekNumber, setActiveWeekNumber] = useState(null);

  // Track Drive-By (DB) picks separately
  const [DBs, setDBs] = useState({});

  // One-off: lock specific game(s) in the second submit
  const secondSubmitLockedGames = ["401772953"]; // <-- use the game ID(s) to lock

  // Helper: determine submission group
  const isFirstSubmitGame = (game) => {
    return ["Wed", "Thu", "Fri", "Sat"].includes(game.day);
  };




const getCurrentTime = () => Date.now();

const hasKickoffPassed = (game) => {
  const kickoff = new Date(game.kickoffUTC).getTime();
  return Number.isFinite(kickoff) && kickoff <= getCurrentTime();
};



  const isInternationalGame = (game) => {
    return game.day === "Sun Intl";
  };

  const isSecondSubmitGame = (game) => {
    return !isFirstSubmitGame(game) && !isInternationalGame(game);
  };

  const firstSubmitGroups = useMemo(() => {
  const firstGames = games.filter(isFirstSubmitGame);

  if (firstGames.length === 0) return [];

  const hasCustomGroups = firstGames.some(
    (game) => game.addSubmitButton
  );

  // Preserve the existing single-group behaviour.
  if (!hasCustomGroups) {
    return [firstGames];
  }

  const groups = [];
  let currentGroup = [];

  firstGames.forEach((game) => {
    currentGroup.push(game);

    if (game.addSubmitButton) {
      groups.push(currentGroup);
      currentGroup = [];
    }
  });

  // Any remaining games become the final group.
  if (currentGroup.length > 0) {
    groups.push(currentGroup);
  }

    return groups;
  }, [games]);

    const secondSubmitGroups = useMemo(() => {
    const secondGames = games.filter(isSecondSubmitGame);

    if (secondGames.length === 0) return [];

    const hasCustomGroups = secondGames.some(
      (game) => game.addSubmitButton
    );

    // Preserve the existing single-group behaviour.
    if (!hasCustomGroups) {
      return [secondGames];
    }

    const groups = [];
    let currentGroup = [];

    secondGames.forEach((game) => {
      currentGroup.push(game);

      if (game.addSubmitButton) {
        groups.push(currentGroup);
        currentGroup = [];
      }
    });

    // Any remaining games become the final group.
    if (currentGroup.length > 0) {
      groups.push(currentGroup);
    }

    return groups;
  }, [games]);

    // First stage is resolved when every configured group
  // has either been submitted or reached its own deadline.
  const areFirstStageGroupsResolved = () => {
  const hasCustomGroups = games.some(
    (game) => isFirstSubmitGame(game) && game.addSubmitButton
    );

    return firstSubmitGroups.every((group, index) => {
      const deadlineGame = hasCustomGroups
        ? group[0]
        : group[group.length - 1];

      return (
        Boolean(submittedFirstGroups[index]) ||
        (deadlineGame && hasKickoffPassed(deadlineGame))
      );
    });
  };


  const getFirstSubmitGroupIndex = (gameId) =>
  firstSubmitGroups.findIndex((group) =>
    group.some((game) => game.id === gameId)
  );

  const isLastGameInFirstSubmitGroup = (gameId) => {
    const groupIndex = getFirstSubmitGroupIndex(gameId);

    if (groupIndex < 0) return false;

    const group = firstSubmitGroups[groupIndex];

    return group[group.length - 1]?.id === gameId;
  };

    const getSecondSubmitGroupIndex = (gameId) =>
    secondSubmitGroups.findIndex((group) =>
      group.some((game) => game.id === gameId)
    );

  const isLastGameInSecondSubmitGroup = (gameId) => {
    const groupIndex = getSecondSubmitGroupIndex(gameId);

    if (groupIndex < 0) return false;

    const group = secondSubmitGroups[groupIndex];

    return group[group.length - 1]?.id === gameId;
  };

  const getFirstSubmitGroupCountdown = (gameId) => {
  const groupIndex = getFirstSubmitGroupIndex(gameId);
  const group = firstSubmitGroups[groupIndex];

  const hasCustomGroups = games.some(
    (game) => isFirstSubmitGame(game) && game.addSubmitButton
  );

  const countdownGame = hasCustomGroups
    ? group?.[0]
    : group?.[group.length - 1];

  return gameCountdowns[countdownGame?.id] || "Kickoff time TBD";
};

const getSecondSubmitGroupCountdown = (gameId) => {
  const groupIndex = getSecondSubmitGroupIndex(gameId);
  const group = secondSubmitGroups[groupIndex];

  const hasCustomGroups = games.some(
    (game) => isSecondSubmitGame(game) && game.addSubmitButton
  );

  const countdownGame = hasCustomGroups
    ? group?.[0]
    : group?.[group.length - 1];

  return gameCountdowns[countdownGame?.id] || "Kickoff time TBD";
};

  const getNextSecondSubmitGroupIndex = () => {
    const hasCustomGroups = games.some(
      (game) =>
        isSecondSubmitGame(game) && game.addSubmitButton
    );

    if (!hasCustomGroups) {
      return 0;
    }

    return secondSubmitGroups.findIndex((group, index) => {
      if (submittedSecondGroups[index]) {
        return false;
      }

      // The final group is not automatically skipped.
      if (index === secondSubmitGroups.length - 1) {
        return true;
      }

      const firstGame = group[0];

      const kickoffPassed =
        firstGame &&
        hasKickoffPassed(firstGame);

      return !kickoffPassed;
    });
  };

 const isSecondSubmitGameLocked = (game) => {
  const hasCustomGroups = games.some(
      (item) =>
        isSecondSubmitGame(item) && item.addSubmitButton
    );

    // Normal Sunday games lock individually.
    if (!hasCustomGroups) {
      return secondLocked || hasKickoffPassed(game);
    }

    // Custom groups lock together at the first game's kickoff.
    const groupIndex = getSecondSubmitGroupIndex(game.id);
    const firstGame = secondSubmitGroups[groupIndex]?.[0];

    return (
      groupIndex < 0 ||
      Boolean(submittedSecondGroups[groupIndex]) ||
      hasKickoffPassed(firstGame)
    );
  };

  const isSecondSubmitGroupButtonDisabled = (groupIndex) => {
    if (groupIndex < 0) return true;

    const hasCustomGroups = games.some(
      (game) =>
        isSecondSubmitGame(game) && game.addSubmitButton
    );

    const group = secondSubmitGroups[groupIndex];

    const deadlineGame = hasCustomGroups
      ? group?.[0]
      : group?.[group.length - 1];

    return (
      groupIndex !== getNextSecondSubmitGroupIndex() ||
      Boolean(submittedSecondGroups[groupIndex]) ||
      !deadlineGame ||
      hasKickoffPassed(deadlineGame)
    );
  };

  
  const getNextFirstSubmitGroupIndex = () => {
    const hasCustomGroups = games.some(
      (game) => isFirstSubmitGame(game) && game.addSubmitButton
    );

    // Keep the original behaviour for normal weeks.
    if (!hasCustomGroups) {
      return submittedFirstGroups.findIndex(
        (submitted) => !submitted
      );
    }

    // Special schedules: skip groups whose kickoff has passed.
    return firstSubmitGroups.findIndex((group, index) => {
      if (submittedFirstGroups[index]) {
        return false;
      }

      const firstGame = group[0];

      const kickoffPassed =
        firstGame &&
        hasKickoffPassed(firstGame);

      return !kickoffPassed;
    });
  };

  const canSubmitFirstGroup = (groupIndex) => {
    return groupIndex === getNextFirstSubmitGroupIndex();
  };

    const isFirstSubmitGameLocked = (game) => {
    const hasCustomGroups = games.some(
      (item) =>
        isFirstSubmitGame(item) && item.addSubmitButton
    );

    // Normal Thu–Sat games lock individually.
    if (!hasCustomGroups) {
      return firstLocked || hasKickoffPassed(game);
    }

    // Custom groups lock together at the first game's kickoff.
    const groupIndex = getFirstSubmitGroupIndex(game.id);
    const firstGame = firstSubmitGroups[groupIndex]?.[0];

    return (
      groupIndex < 0 ||
      Boolean(submittedFirstGroups[groupIndex]) ||
      hasKickoffPassed(firstGame)
    );
  };

  // Helper: check if a game's kickoff has already passed
  const hasGameStarted = (game) => {
    if (!game.date) return false; // fallback if no date
    return new Date(game.date) < new Date(); // true if in the past
  };

  // Map of previously picked teams (won) for the survivor dropdown
  const previousPickMap = useMemo(() => {
    const map = {};

    if (!survivorPicks || !currentWeek) return map;

    survivorPicks
      .filter(
        (pick) =>
          pick.season === activeSeason &&
          pick.week < currentWeek.weekNumber &&
          pick.team
      )
      .forEach((pick) => {
        map[pick.team.trim().toLowerCase()] = true;
      });

    return map;
  }, [survivorPicks, currentWeek, activeSeason]);


  useEffect(() => {
  const fetchWeekGames = async () => {
    try {
      // Find the most recently saved Week Setup
      const { data: latestConfig, error: latestConfigError } =
        await supabase
          .from("league_game_config")
          .select("season, week, updated_at")
          .order("updated_at", { ascending: false })
          .limit(1)
          .maybeSingle();

      if (latestConfigError) {
        throw latestConfigError;
      }

      if (!latestConfig) {
        console.error("No saved league game configuration found.");
        return;
      }

      const season = latestConfig.season;
      const week = latestConfig.week;

      setActiveSeason(season);
      setActiveWeekNumber(week);

      console.log(
        "Fetching schedule:",
        "season:",
        season,
        "week:",
        week
      );

      // ---- Fetch current-season ESPN schedule ----
        const resWeek = await fetch(
          `https://site.web.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard?year=${season}&seasontype=2&week=${week}`
        );

        if (!resWeek.ok) {
          throw new Error(`ESPN returned ${resWeek.status}`);
        }

        const weekData = await resWeek.json();

        // Map ESPN games. ESPN supplies the current betting favorite
        // in competition.odds[].awayTeamOdds/homeTeamOdds.
        const weekGames = (weekData.events || []).map((game) => {
          const competition = game.competitions?.[0];
          const competitors = competition?.competitors || [];

          const home = competitors.find(
            (team) => team.homeAway === "home"
          );
          const away = competitors.find(
            (team) => team.homeAway === "away"
          );

          const homeTeam =
            home?.team?.displayName || "";
          const awayTeam =
            away?.team?.displayName || "";

          const matchup = [awayTeam, homeTeam];

          const odds = competition?.odds?.[0];

          let favoriteTeam = "";

          if (odds?.awayTeamOdds?.favorite) {
            favoriteTeam = awayTeam;
          } else if (odds?.homeTeamOdds?.favorite) {
            favoriteTeam = homeTeam;
          } else if (odds?.details) {
            const details = String(odds.details);
            const awayAbbreviation =
              away?.team?.abbreviation || "";
            const homeAbbreviation =
              home?.team?.abbreviation || "";

            if (
              awayAbbreviation &&
              details.startsWith(`${awayAbbreviation} `)
            ) {
              favoriteTeam = awayTeam;
            } else if (
              homeAbbreviation &&
              details.startsWith(`${homeAbbreviation} `)
            ) {
              favoriteTeam = homeTeam;
            }
          }

          const kickoffUTC = new Date(game.date);

          let day = new Intl.DateTimeFormat("en-US", {
            weekday: "short",
            timeZone: "America/New_York",
          }).format(kickoffUTC);

          const hourET = Number(
            new Intl.DateTimeFormat("en-US", {
              hour: "numeric",
              hourCycle: "h23",
              timeZone: "America/New_York",
            }).format(kickoffUTC)
          );

          const isEarlyIntlSunday =
            day === "Sun" && hourET < 12;

          if (isEarlyIntlSunday) {
            day = "Sun Intl";
          }

          const location =
            competition?.venue?.address?.city ||
            competition?.venue?.fullName ||
            "";

          const internationalLocations = [
            "London",
            "Germany",
            "Frankfurt",
            "Tottenham",
            "Wembley",
            "Munich",
            "Mexico",
            "Brazil",
            "Sao Paulo",
            "Madrid",
            "Melbourne",
          ];

          const displayDay = internationalLocations.some((loc) =>
            location.includes(loc)
          )
            ? `${day} ${location}`
            : day;

          return {
            id: game.id,
            teams: matchup,
            day,
            displayDay,
            location,
            kickoffUTC,
            date: game.date,
            homeTeam,
            awayTeam,
            favoriteTeam,
          };
        });

        // ---- Fetch league game configuration ----
        const { data: configData, error: configError } =
          await supabase
            .from("league_game_config")
            .select(
              "game_id, drive_by_enabled, drive_by_team, ps_game_of_week, ps_team, spread, add_submit_button"
            )
            .eq("season", season)
            .eq("week", week);

        if (configError) {
          console.error(
            "Error fetching league game config:",
            configError
          );
        }

        const configMap = new Map(
          (configData || []).map((row) => [
            String(row.game_id),
            row,
          ])
        );

        const mergedGames = weekGames.map((game) => {
          const cfg = configMap.get(String(game.id));

          return {
            ...game,
            dbEnabled: Boolean(cfg?.drive_by_enabled),
            dbTeam: cfg?.drive_by_team || "",
            pointSpread: cfg?.spread
              ? [cfg.spread]
              : [],
            psTeam: cfg?.ps_team || "",
            addSubmitButton: Boolean(cfg?.add_submit_button),
          };
        });

        mergedGames.sort(
  (a, b) =>
    new Date(a.kickoffUTC).getTime() -
    new Date(b.kickoffUTC).getTime()
);

        setGames(mergedGames);

        const teams = Array.from(
          new Set(
            mergedGames.flatMap((game) => game.teams)
          )
        ).sort();

        setAllTeams(teams);

        setCurrentWeek({
          season,
          weekNumber: week,
        });

      } catch (err) {
        console.error(
          "Error fetching week games:",
          err
        );
      }
    };

    fetchWeekGames();
  }, []);


  useEffect(() => {
    const getUser = async () => {
      const { data, error } =
        await supabase.auth.getUser();

      if (error) {
        console.error("Error fetching user:", error);
        return;
      }

      setUser(data.user);
    };

    getUser();
  }, []);


    // Restore previously submitted picks when returning to the page
  useEffect(() => {
    const fetchExistingPicks = async () => {
      if (!user || !activeSeason || !activeWeekNumber) return;

      const { data, error } = await supabase
        .from("weekly_picks")
        .select("*")
        .eq("user_id", user.id)
        .eq("season", activeSeason)
        .eq("week", activeWeekNumber)
        .maybeSingle();

      if (error) {
        console.error(
          "Error fetching existing picks:",
          error
        );
        return;
      }

      if (!data) {
        setSubmittedFirstGroups(
          firstSubmitGroups.map(() => false)
        );
        setSubmittedSecondGroups(
          secondSubmitGroups.map(() => false)
        );
        setSubmittedFirst(false);
        setSubmittedSecond(false);
        return;
      }

      // Restore saved selections
      setSelectedTeams(data.picks || {});
      setDBs(data.dbs || {});
      setPointSpreadSelection(
        data.point_spreads || {}
      );

      if (data.survivor_pick) {
        setSurvivorPick(data.survivor_pick);
      }

      // Determine which submission groups have already
      // been saved.
      const savedPicks = data.picks || {};

      const firstGames = games.filter(isFirstSubmitGame);

      const internationalGames = games.filter(
        isInternationalGame
      );

      const secondGames = games.filter(
        isSecondSubmitGame
      );

      const hasCustomFirstGroups = games.some(
        (game) => isFirstSubmitGame(game) && game.addSubmitButton
      );

      const hasCustomSecondGroups = games.some(
        (game) => isSecondSubmitGame(game) && game.addSubmitButton
      );

      const firstGroupCompletion = firstSubmitGroups.map((group) => {
        if (group.length === 0) return false;

        if (hasCustomFirstGroups) {
          return (
            group.every((game) => savedPicks[game.id]) ||
            hasKickoffPassed(group[0])
          );
        }

        return group.every(
          (game) =>
            savedPicks[game.id] || hasKickoffPassed(game)
        );
      });

      const secondGroupCompletion = secondSubmitGroups.map((group) => {
        if (group.length === 0) return false;

        if (hasCustomSecondGroups) {
          return (
            group.every((game) => savedPicks[game.id]) ||
            hasKickoffPassed(group[0])
          );
        }

        return group.every(
          (game) =>
            savedPicks[game.id] || hasKickoffPassed(game)
        );
      });

      const firstComplete =
        firstGroupCompletion.length > 0 &&
        firstGroupCompletion.every(Boolean);

      const internationalComplete =
        internationalGames.length > 0 &&
        internationalGames.every(
          (game) => savedPicks[game.id]
        );

      const secondComplete =
        secondGroupCompletion.length > 0 &&
        secondGroupCompletion.every(Boolean);

      setSubmittedFirst(firstComplete);
      setSubmittedFirstGroups(firstGroupCompletion);
      setSubmittedSecondGroups(secondGroupCompletion);

      setSubmittedInternational(
        internationalGames.length === 0 ||
        internationalComplete
      );

      setSubmittedSecond(
        secondGames.length > 0
          ? secondComplete
          : (firstGames.length === 0 || firstComplete) &&
            (internationalGames.length === 0 || internationalComplete)
      );
    };

    fetchExistingPicks();
    }, [
      user,
      games,
      firstSubmitGroups,
      secondSubmitGroups,
      activeSeason,
      activeWeekNumber
    ]);
  

  // Fetch all past survivor picks for this user
  useEffect(() => {
    async function fetchSurvivorPicks() {
      if (!user || !activeSeason || !activeWeekNumber) return;

      const { data, error } = await supabase
        .from("survivor_picks")
        .select("*")
        .eq("user_id", user.id)
        .eq("season", activeSeason);

      if (error) {
        console.error(
          "Error fetching survivor picks:",
          error
        );
            } else {
        setSurvivorPicks(data);

        const hasLost = (data || []).some(
          (pick) =>
            pick.week < activeWeekNumber &&
            pick.result === "loss"
        );

        setSurvivorLost(hasLost);
      }
    }

    fetchSurvivorPicks();
  }, [user, activeSeason, activeWeekNumber]);


  // ------------------------------
  // Kickoff helpers
  // ------------------------------

  const firstKickoff = useMemo(() => {
    const firstGames = games.filter(isFirstSubmitGame);

    if (firstGames.length === 0) return null;

    return new Date(
      Math.min(
        ...firstGames.map((g) =>
          new Date(g.kickoffUTC).getTime()
        )
      )
    );
  }, [games]);

  const internationalKickoff = useMemo(() => {
  const internationalGames = games.filter(
    isInternationalGame
  );

  if (internationalGames.length === 0) return null;

  return new Date(
      Math.min(
        ...internationalGames.map((g) =>
          new Date(g.kickoffUTC).getTime()
        )
      )
    );
  }, [games]);

  const secondKickoff = useMemo(() => {
    const secondGames = games.filter(
      isSecondSubmitGame
    );

    if (secondGames.length === 0) return null;

    return new Date(
      Math.min(
        ...secondGames.map((g) =>
          new Date(g.kickoffUTC).getTime()
        )
      )
    );
  }, [games]);


  // ------------------------------
  // Countdown effect
  // ------------------------------

  useEffect(() => {
    const setupCountdown = (kickoff, setStr) => {
      if (!kickoff) {
        setStr("Kickoff time TBD");
        return () => {};
      }

      const update = () => {
        const diff = kickoff - new Date();

        if (diff <= 0) {
          setStr(
            "Kickoff reached!"
          );
        } else {
          const hours = Math.floor(
            diff / (1000 * 60 * 60)
          );
          const minutes = Math.floor(
            (diff % (1000 * 60 * 60)) /
              (1000 * 60)
          );
          const seconds = Math.floor(
            (diff % (1000 * 60)) /
              1000
          );

          setStr(
            `Time until kickoff: ${hours}h ${minutes}m ${seconds}s`
          );
        }
      };

      update();

      const timerId =
        setInterval(update, 1000);

      return () =>
        clearInterval(timerId);
    };
    
    const cleanupFirst =
      setupCountdown(
        firstKickoff,
        setTimeFirst
      );

    const cleanupInternational =
      setupCountdown(
        internationalKickoff,
        setTimeInternational
      );

    const cleanupSecond =
      setupCountdown(
        secondKickoff,
        setTimeSecond
      );

      return () => {
        cleanupFirst();
        cleanupInternational();
        cleanupSecond();
      };
      }, [
        firstKickoff,
        internationalKickoff,
        secondKickoff,
      ]);

  useEffect(() => {
      const updateGameCountdowns = () => {
        const now = getCurrentTime();
        const updatedCountdowns = {};

        games
           .filter(
            (game) =>
              isFirstSubmitGame(game) ||
              isSecondSubmitGame(game)
          )
          .forEach((game) => {
            const kickoff = new Date(game.kickoffUTC).getTime();
            const diff = kickoff - now;

            if (!Number.isFinite(kickoff)) {
              updatedCountdowns[game.id] = "Kickoff time TBD";
            } else if (diff <= 0) {
              updatedCountdowns[game.id] = "Kickoff reached!";
            } else {
              const hours = Math.floor(
                diff / (1000 * 60 * 60)
              );
              const minutes = Math.floor(
                (diff % (1000 * 60 * 60)) / (1000 * 60)
              );
              const seconds = Math.floor(
                (diff % (1000 * 60)) / 1000
              );

              updatedCountdowns[game.id] =
                `Time until kickoff: ${hours}h ${minutes}m ${seconds}s`;
            }
          });

        setGameCountdowns(updatedCountdowns);
      };

      updateGameCountdowns();

      const timerId = setInterval(updateGameCountdowns, 1000);

      return () => clearInterval(timerId);
    }, [games]);

  // ------------------------------
  // Pick locking
  // ------------------------------

  const firstLocked = submittedFirst;

  const isFirstSubmitGroupButtonDisabled = (groupIndex) => {
    if (groupIndex < 0) return true;

    const hasCustomGroups = games.some(
      (item) => isFirstSubmitGame(item) && item.addSubmitButton
    );

    // Preserve normal weekly behaviour.
    if (!hasCustomGroups) {
      const group = firstSubmitGroups[groupIndex];
      const finalGame = group?.[group.length - 1];

      return (
        firstLocked ||
        !canSubmitFirstGroup(groupIndex) ||
        !finalGame ||
        hasKickoffPassed(finalGame)
      );
    }

    // Custom group deadline is its first game's kickoff.
    const group = firstSubmitGroups[groupIndex];
    const firstGame = group?.[0];

    return (
      !canSubmitFirstGroup(groupIndex) ||
      Boolean(submittedFirstGroups[groupIndex]) ||
      !firstGame ||
      hasKickoffPassed(firstGame)
    );
  };

  const internationalLocked =
    submittedInternational ||
    timeInternational === "Kickoff reached!";

  const hasCustomSecondGroups = games.some(
    (game) => isSecondSubmitGame(game) && game.addSubmitButton
  );

  const finalSecondGroup =
    secondSubmitGroups[secondSubmitGroups.length - 1];

  const secondLocked =
    submittedSecond ||
    (
      hasCustomSecondGroups &&
      finalSecondGroup?.[0] &&
      hasKickoffPassed(finalSecondGroup[0])
    );

  const firstStageReady = areFirstStageGroupsResolved();

  const hasInternationalStage =
    games.some(isInternationalGame);

  const internationalStageReady =
    !hasInternationalStage ||
    submittedInternational ||
    timeInternational === "Kickoff reached!";


  // ------------------------------
  // Handlers
  // ------------------------------

  const toggleSlider = (
    id,
    checked,
    dbTeam
  ) => {
    setSliderOn((prev) => ({
      ...prev,
      [id]: checked,
    }));

    setSelectedTeams((prev) => ({
      ...prev,
      [id]: checked
        ? dbTeam
        : "",
    }));

    setDBs((prev) => {
      const newDBs = {
        ...prev,
      };

      if (checked) {
        newDBs[id] = dbTeam;
      } else {
        delete newDBs[id];
      }

      return newDBs;
    });
  };


const DBToggle = (
  game,
  locked
) => {
  if (!game.dbEnabled) {
    return null;
  }

  const isOn =
    Boolean(DBs[game.id]);

  return (
    <div
      className={`flex items-center gap-2 ${
        locked ? "opacity-50" : ""
      }`}
    >
      <span className="text-base">
        {game.dbTeam}
      </span>

      <label className="relative inline-flex items-center cursor-pointer">
        <input
          type="checkbox"
          checked={isOn}
          onChange={(e) =>
            toggleSlider(
              game.id,
              e.target.checked,
              game.dbTeam
            )
          }
          disabled={locked}
          className="sr-only peer"
        />

        <div className="w-11 h-6 bg-gray-200 rounded-full peer peer-checked:bg-green-500 transition-all after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:after:translate-x-full"></div>
      </label>
    </div>
  );
};


  const handleSelectChange = (
    id,
    value,
    dbTeam
  ) => {
    setSelectedTeams((prev) => ({
      ...prev,
      [id]: value,
    }));

    if (
      dbTeam &&
      value === dbTeam
    ) {
      setDBs((prev) => ({
        ...prev,
        [id]: value,
      }));
    } else if (dbTeam) {
      setDBs((prev) => {
        const next = {
          ...prev,
        };

        delete next[id];

        return next;
      });
    }
  };


  const handlePointSpreadChange = (
    id,
    value
  ) => {
    setPointSpreadSelection(
      (prev) => ({
        ...prev,
        [id]: value,
      })
    );
  };


  const onSubmitFirst = async (groupIndex = 0) => {
  const currentGroup = firstSubmitGroups[groupIndex] || [];
  const nextGroupIndex = getNextFirstSubmitGroupIndex();

    if (groupIndex !== nextGroupIndex) {
      setWarnMessages([
        `Please submit Game ${nextGroupIndex + 1} before submitting this game.`
      ]);
      setWarnOpen(true);
      return;
    }
    setWarnMessages([]);

    const eligibleGames = currentGroup.filter(
      (game) => !hasKickoffPassed(game)
    );

    const missing = eligibleGames.filter(
      (game) => !selectedTeams[game.id]
    );

    if (missing.length > 0) {
      setWarnMessages([
        `Please make all picks before submitting.`
      ]);
      setWarnOpen(true);
      return;
    }

    const missingPointSpread = eligibleGames.filter(
      (g) =>
        g.pointSpread?.length > 0 &&
        !pointSpreadSelection[g.id]
    );

    if (missingPointSpread.length > 0) {
      setWarnMessages([
        "Please select the Disruptor Point Spread before submitting."
      ]);
      setWarnOpen(true);
      return;
    }
    

    const submittedGameIds = eligibleGames.map((g) => g.id);

    const submittedPicks = Object.fromEntries(
      submittedGameIds
        .filter((id) => selectedTeams[id])
        .map((id) => [id, selectedTeams[id]])
    );

    const submittedDBs = Object.fromEntries(
      submittedGameIds
        .filter((id) => DBs[id])
        .map((id) => [id, DBs[id]])
    );

    const submittedPointSpreads = Object.fromEntries(
      submittedGameIds
        .filter((id) => pointSpreadSelection[id])
        .map((id) => [id, pointSpreadSelection[id]])
    );

    // Retrieve existing saved picks before updating the record.
    const { data: existingData, error: existingError } =
      await supabase
        .from("weekly_picks")
        .select("picks, dbs, point_spreads, survivor_pick")
        .eq("user_id", user.id)
        .eq("season", activeSeason)
        .eq("week", activeWeekNumber)
        .maybeSingle();

    if (existingError) {
      console.error("Error retrieving existing picks:", existingError);
      setWarnMessages(["Unable to save picks."]);
      setWarnOpen(true);
      return;
    }

    const payload = {
      season: activeSeason,
      week: activeWeekNumber,
      picks: {
        ...(existingData?.picks || {}),
        ...submittedPicks,
      },
      dbs: {
        ...(existingData?.dbs || {}),
        ...submittedDBs,
      },
      point_spreads: {
        ...(existingData?.point_spreads || {}),
        ...submittedPointSpreads,
      },
      survivor_pick:
        survivorPick || existingData?.survivor_pick || null,
    };

    const { error } = await supabase
      .from("weekly_picks")
      .upsert(
        {
          user_id: user.id,
          username:
            user.user_metadata?.username ||
            user.email ||
            "Unknown",
          ...payload,
        },
        {
          onConflict: "user_id,season,week",
        }
      );

    if (error) {
      console.error(
        "Error saving picks:",
        error
      );
      setWarnMessages([
        "Unable to save picks."
      ]);
      setWarnOpen(true);
      return;
    }

    const updatedGroups = [...submittedFirstGroups];
      updatedGroups[groupIndex] = true;

      setSubmittedFirstGroups(updatedGroups);
      setSubmittedFirst(updatedGroups.every(Boolean));

      setConfirmMsg(
        `Your first set of picks (Game ${groupIndex + 1}) has been submitted.`
      );
      setConfirmOpen(true);
  };

  const onSubmitInternational = async () => {
  setWarnMessages([]);

    const firstStageReady = areFirstStageGroupsResolved();

    if (!firstStageReady) {
      setWarnMessages([
        "Please submit your first game picks before submitting the International game."
      ]);
      setWarnOpen(true);
      return;
    }

  const missing = games
    .filter(isInternationalGame)
    .filter((g) => !selectedTeams[g.id]);

  if (missing.length > 0) {
    setWarnMessages([
      "Please make all international game picks before submitting."
    ]);
    setWarnOpen(true);
    return;
  }

  const missingPointSpread = games
    .filter(isInternationalGame)
    .filter(
      (g) =>
        g.pointSpread?.length > 0 &&
        !pointSpreadSelection[g.id]
    );

  if (missingPointSpread.length > 0) {
    setWarnMessages([
      "Please select the Disruptor Point Spread before submitting."
    ]);
    setWarnOpen(true);
    return;
  }

  const submittedGameIds = games
  .filter(
    (g) =>
      (submittedFirst && isFirstSubmitGame(g)) ||
      isInternationalGame(g)
  )
  .map((g) => g.id);

  const submittedPicks = Object.fromEntries(
    submittedGameIds
      .filter((id) => selectedTeams[id])
      .map((id) => [id, selectedTeams[id]])
  );

  const submittedDBs = Object.fromEntries(
    submittedGameIds
      .filter((id) => DBs[id])
      .map((id) => [id, DBs[id]])
  );

  const submittedPointSpreads = Object.fromEntries(
    submittedGameIds
      .filter((id) => pointSpreadSelection[id])
      .map((id) => [id, pointSpreadSelection[id]])
  );


  // Retrieve previously saved submissions so they are not overwritten.
  const { data: existingData, error: existingError } =
    await supabase
      .from("weekly_picks")
      .select("picks, dbs, point_spreads, survivor_pick")
      .eq("user_id", user.id)
      .eq("season", activeSeason)
      .eq("week", activeWeekNumber)
      .maybeSingle();

  if (existingError) {
    console.error("Error retrieving existing picks:", existingError);
    setWarnMessages(["Unable to retrieve your previously submitted picks."]);
    setWarnOpen(true);
    return;
  }

    const payload = {
    season: activeSeason,
    week: activeWeekNumber,
    picks: {
      ...(existingData?.picks || {}),
      ...submittedPicks,
    },
    dbs: {
      ...(existingData?.dbs || {}),
      ...submittedDBs,
    },
    point_spreads: {
      ...(existingData?.point_spreads || {}),
      ...submittedPointSpreads,
    },
    survivor_pick:
      survivorPick || existingData?.survivor_pick || null,
  };

  const { error } = await supabase
    .from("weekly_picks")
    .upsert(
      {
        user_id: user.id,
        username:
          user.user_metadata?.username ||
          user.email ||
          "Unknown",
        ...payload,
      },
      {
        onConflict: "user_id,season,week",
      }
    );

  if (error) {
    console.error(
      "Error saving international picks:",
      error
    );
    setWarnMessages([
      "Unable to save picks."
    ]);
    setWarnOpen(true);
    return;
  }

  setSubmittedInternational(true);
  setConfirmMsg(
    "Your international game picks have been submitted."
  );
  setConfirmOpen(true);
};


const onSubmitSecond = async (groupIndex = secondSubmitGroups.length - 1) => {
  setWarnMessages([]);

  const firstStageReady = areFirstStageGroupsResolved();

  const hasInternationalStage =
    games.some(isInternationalGame);

  const internationalStageReady =
    !hasInternationalStage ||
    submittedInternational ||
    timeInternational === "Kickoff reached!";

  if (!firstStageReady || !internationalStageReady) {
    setWarnMessages([
      !firstStageReady
        ? "Please submit your first game picks before submitting the remaining picks."
        : "Please submit your International game picks before submitting the remaining picks."
    ]);
    setWarnOpen(true);
    return;
  }

  const currentGroup = secondSubmitGroups[groupIndex];

  if (!currentGroup || currentGroup.length === 0) {
    return;
  }

  // Enforce the submission order.
  if (groupIndex !== getNextSecondSubmitGroupIndex()) {
    setWarnMessages([
      "Please submit the game groups in order."
    ]);
    setWarnOpen(true);
    return;
  }

  // Do not allow a group to be submitted after its cutoff.
  if (isSecondSubmitGroupButtonDisabled(groupIndex)) {
    return;
  }

  const isFinalGroup =
    groupIndex === secondSubmitGroups.length - 1;

  // Validate only the games in this group.
  const eligibleGames = currentGroup.filter(
    (game) => !hasKickoffPassed(game)
  );

  const missing = eligibleGames.filter(
    (game) => !selectedTeams[game.id]
  );

  if (missing.length > 0) {
    setWarnMessages([
      "Please make all remaining picks before submitting."
    ]);
    setWarnOpen(true);
    return;
  }

  const missingPointSpread = eligibleGames.filter(
    (game) =>
      game.pointSpread?.length > 0 &&
      !pointSpreadSelection[game.id]
  );

  if (missingPointSpread.length > 0) {
    setWarnMessages([
      "Please select the Disruptor Point Spread before submitting."
    ]);
    setWarnOpen(true);
    return;
  }

  // Drive-By and Survivor checks apply to the final group only.
  if (isFinalGroup) {
    const messages = [];

    const driveByOK = Object.keys(DBs).length > 0;

    if (!driveByOK) {
      messages.push(
        "Select at least one Drive-By for the week."
      );
    }

    if (!survivorLost && !survivorPick) {
      messages.push(
        "Select your Survivor pick."
      );
    }

    if (messages.length > 0) {
      setWarnMessages(messages);
      setWarnOpen(true);
      return;
    }
  }

  const submittedGameIds = eligibleGames.map(
    (game) => game.id
  );

  const submittedPicks = Object.fromEntries(
    submittedGameIds
      .filter((id) => selectedTeams[id])
      .map((id) => [id, selectedTeams[id]])
  );

  const submittedDBs = isFinalGroup
    ? Object.fromEntries(
        Object.entries(DBs).filter(
          ([id]) => games.some((game) => game.id === id)
        )
      )
    : Object.fromEntries(
        submittedGameIds
          .filter((id) => DBs[id])
          .map((id) => [id, DBs[id]])
      );

  const submittedPointSpreads = Object.fromEntries(
    submittedGameIds
      .filter((id) => pointSpreadSelection[id])
      .map((id) => [id, pointSpreadSelection[id]])
  );

  // Retrieve previously saved submissions so they are not overwritten.
  const {
    data: existingData,
    error: existingError
  } = await supabase
    .from("weekly_picks")
    .select("picks, dbs, point_spreads, survivor_pick")
    .eq("user_id", user.id)
    .eq("season", activeSeason)
    .eq("week", activeWeekNumber)
    .maybeSingle();

  if (existingError) {
    console.error(
      "Error retrieving existing picks:",
      existingError
    );
    setWarnMessages([
      "Unable to retrieve your previously submitted picks."
    ]);
    setWarnOpen(true);
    return;
  }

  const payload = {
    season: activeSeason,
    week: activeWeekNumber,
    picks: {
      ...(existingData?.picks || {}),
      ...submittedPicks,
    },
    dbs: {
      ...(existingData?.dbs || {}),
      ...submittedDBs,
    },
    point_spreads: {
      ...(existingData?.point_spreads || {}),
      ...submittedPointSpreads,
    },
    survivor_pick: isFinalGroup
      ? survivorPick || existingData?.survivor_pick || null
      : existingData?.survivor_pick || null,
  };

  const { error } = await supabase
    .from("weekly_picks")
    .upsert(
      {
        user_id: user.id,
        username:
          user.user_metadata?.username ||
          user.email ||
          "Unknown",
        ...payload,
      },
      {
        onConflict: "user_id,season,week",
      }
    );

  if (error) {
    console.error(
      "Error saving picks:",
      error
    );
    setWarnMessages([
      "Unable to save picks."
    ]);
    setWarnOpen(true);
    return;
  }

  // Save the Survivor pick only when the final group is submitted.
  if (isFinalGroup && survivorPick) {
    const { error: survivorError } = await supabase
      .from("survivor_picks")
      .upsert(
        {
          user_id: user.id,
          username:
            user.user_metadata?.username ||
            user.email ||
            "Unknown",
          season: activeSeason,
          week: activeWeekNumber,
          team: survivorPick,
          result: null,
        },
        {
          onConflict: "user_id,season,week",
        }
      );

    if (survivorError) {
      console.error(
        "Error saving survivor pick:",
        survivorError
      );
    }
  }

  const updatedGroups = [...submittedSecondGroups];
  updatedGroups[groupIndex] = true;

  setSubmittedSecondGroups(updatedGroups);

  if (isFinalGroup) {
    setSubmittedSecond(true);
    setConfirmMsg(
      "Your remaining picks have been submitted."
    );
  } else {
    setConfirmMsg(
      "Your game picks have been submitted."
    );
  }

  setConfirmOpen(true);
};



  const getPointSpreadOptions = (
    game
  ) => {
    const configuredSpread =
      Number(
        game.pointSpread?.[0]
      );

    if (!Number.isFinite(configuredSpread)) {
      return [];
    }

    const psTeam =
      game.psTeam;

    if (!psTeam) {
      return [];
    }

    const otherTeam =
      game.teams.find(
        (team) => team !== psTeam
      );

    if (!otherTeam) {
      return [];
    }

    const amount =
      Math.abs(configuredSpread);

    const psLabel =
      configuredSpread > 0
        ? `+${amount}`
        : configuredSpread < 0
        ? `-${amount}`
        : "0";

    const oppositeSpread =
      configuredSpread > 0
        ? `-${amount}`
        : configuredSpread < 0
        ? `+${amount}`
        : "0";

    return [
      {
        value: `${psTeam} | ${psLabel}`,
        label: `${psTeam} ${psLabel}`,
        team: psTeam,
      },
      {
        value: `${otherTeam} | ${oppositeSpread}`,
        label: `${otherTeam} ${oppositeSpread}`,
        team: otherTeam,
      },
    ];
  };


  // ---- UI ----

  if (!currentWeek) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        Loading...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 px-6 pt-6">
      <div className="w-full max-w-5xl mx-auto space-y-4">

        <PageHeader>
          {currentWeek.season} &nbsp;&nbsp; Week {currentWeek.weekNumber}
        </PageHeader>

        {/* ===== DESKTOP TABLE ===== */}

        <table className="hidden md:table w-full border-collapse">
          <thead className="bg-gray-100">
            <tr>
              <th className="p-3 text-left w-1/4">Matchup</th>
              <th className="p-3 text-left w-1/6">Day</th>
              <th className="p-3 text-left w-1/6">DB</th>
              <th className="p-3 text-left w-1/4">Point Spread</th>
              <th className="p-3 text-left w-1/4">Select</th>
            </tr>
          </thead>

          <tbody>
            {(() => {

              const lastInternationalIndex =
                Math.max(
                  ...games.map(
                    (g, idx) =>
                      isInternationalGame(g)
                        ? idx
                        : -1
                  )
                );

              return games.map(
                (game, idx) => {
                  const locked =
                    isFirstSubmitGame(game)
                      ? isFirstSubmitGameLocked(game)
                      : isInternationalGame(game)
                      ? internationalLocked
                      : isSecondSubmitGameLocked(game);

                  return (
                    <React.Fragment
                      key={game.id}
                    >
                      {/* ===== MATCHUP ROW ===== */}

                      <tr>
                        <td className="p-3">
                          {game.teams[0]} at{" "}
                          {game.teams[1]}
                        </td>

                        <td className="p-3">
                          {game.displayDay.startsWith("Sun Intl") ? (
                            <>
                              Sun <span className="font-bold">Intl {game.location}</span>
                            </>
                          ) : (
                            game.displayDay
                          )}
                        </td>

                        <td className="p-3">
                          {DBToggle(
                            game,
                            locked
                          )}
                        </td>

                        <td className="p-3">
                          {game.pointSpread?.length >
                            0 && (
                            <select
                              className={`border rounded p-1 w-full ${
                                pointSpreadSelection[
                                  game.id
                                ]
                                  ? "bg-yellow-200"
                                  : ""
                              }`}
                              value={
                                pointSpreadSelection[
                                  game.id
                                ] || ""
                              }
                              onChange={(e) =>
                                handlePointSpreadChange(
                                  game.id,
                                  e.target.value
                                )
                              }
                              disabled={locked}
                            >
                              <option value="">
                                -- Disruptor Point Spread --
                              </option>

                              {getPointSpreadOptions(
                                game
                              ).map(
                                (option) => (
                                  <option
                                    key={
                                      option.value
                                    }
                                    value={
                                      option.value
                                    }
                                  >
                                    {
                                      option.label
                                    }
                                  </option>
                                )
                              )}
                            </select>
                          )}
                        </td>

                        <td className="p-3">
                          <select
                            className={`border rounded p-1 w-full ${
                              selectedTeams[game.id]
                                ? "bg-yellow-200"
                                : ""
                            }`}
                            value={
                              selectedTeams[game.id] || ""
                            }
                            onChange={(e) =>
                              handleSelectChange(
                                game.id,
                                e.target.value,
                                game.dbTeam
                              )
                            }
                            disabled={
                            locked ||
                            (isSecondSubmitGame(game) &&
                              secondSubmitLockedGames.includes(
                                String(game.id)
                              ))
                          }
                          >
                            <option value="">
                              {isSecondSubmitGame(game) &&
                                secondSubmitLockedGames.includes(
                                  String(game.id)
                                )
                                  ? "Game locked"
                                  : "-- Select Team --"}
                            </option>

                            {game.teams.map(
                              (team) => (
                                <option
                                  key={team}
                                  value={team}
                                >
                                  {team}
                                </option>
                              )
                            )}
                          </select>
                        </td>
                      </tr>

                      {isFirstSubmitGame(game) &&
                        isLastGameInFirstSubmitGroup(game.id) && (
                        <tr>
                          <td
                            colSpan={5}
                            className="p-3"
                          >
                            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 rounded-lg bg-white border p-3">
                              <span className="font-semibold">
                                {getFirstSubmitGroupCountdown(game.id)}
                              </span>

                              <button
                                onClick={() =>
                                  onSubmitFirst(
                                    getFirstSubmitGroupIndex(game.id)
                                  )
                                }
                                disabled={isFirstSubmitGroupButtonDisabled(
                                  getFirstSubmitGroupIndex(game.id)
                                )}
                                className={`px-4 py-2 rounded font-semibold text-white transition
                                  ${
                                    isFirstSubmitGroupButtonDisabled(
                                      getFirstSubmitGroupIndex(game.id)
                                    )
                                      ? "bg-gray-400 cursor-not-allowed"
                                      : "bg-green-500 hover:bg-green-600 active:bg-green-700"
                                  }`}
                                >
                                  {`Submit Game ${getFirstSubmitGroupIndex(game.id) + 1}`}
                                </button>
                            </div>
                          </td>
                        </tr>
                      )}

                      {idx === lastInternationalIndex && (
                        <tr>
                          <td colSpan={5} className="p-3">
                            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 rounded-lg bg-white border p-3">
                              <span className="font-semibold">
                                {timeInternational || "Kickoff time TBD"}
                              </span>

                              <button
                                onClick={onSubmitInternational}
                                disabled={internationalLocked}
                                className={`px-4 py-2 rounded font-semibold text-white transition
                                  ${
                                    internationalLocked
                                      ? "bg-gray-400 cursor-not-allowed"
                                      : "bg-orange-500 hover:bg-orange-600 active:bg-orange-700"
                                  }`}
                              >
                                Submit International Game
                              </button>
                            </div>
                          </td>
                        </tr>
                      )}

                      {isSecondSubmitGame(game) &&
                        isLastGameInSecondSubmitGroup(game.id) &&
                        getSecondSubmitGroupIndex(game.id) <
                          secondSubmitGroups.length - 1 && (
                          <tr>
                            <td colSpan={5} className="p-3">
                              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 rounded-lg bg-white border p-3">
                                <span className="font-semibold">
                                  {getSecondSubmitGroupCountdown(game.id)}
                                </span>

                                <button
                                  onClick={() =>
                                    onSubmitSecond(getSecondSubmitGroupIndex(game.id))
                                  }
                                  disabled={isSecondSubmitGroupButtonDisabled(
                                    getSecondSubmitGroupIndex(game.id)
                                  )}
                                  className={`px-4 py-2 rounded font-semibold text-white transition
                                    ${
                                      isSecondSubmitGroupButtonDisabled(
                                        getSecondSubmitGroupIndex(game.id)
                                      )
                                        ? "bg-gray-400 cursor-not-allowed"
                                        : "bg-blue-500 hover:bg-blue-600 active:bg-blue-700"
                                    }`}
                                >
                                  {`Submit Game ${getSecondSubmitGroupIndex(game.id) + 1}`}
                                </button>
                              </div>
                            </td>
                          </tr>
                      )}

                    </React.Fragment>
                  );
                }
              );
            })()}

            {!survivorLost && (
              <tr className="bg-gray-50">
                <td
                  colSpan={4}
                  className="p-3 font-semibold"
                >
                  Survivor Pick:
                </td>

                <td className="p-3">
                  <select
                    className={`border rounded p-1 w-full ${
                      survivorPick
                        ? "bg-yellow-200"
                        : ""
                    } ${
                      secondLocked ||
                      survivorLost
                        ? "opacity-60 cursor-not-allowed"
                        : ""
                    }`}
                    value={survivorPick}
                    onChange={(e) =>
                      setSurvivorPick(
                        e.target.value
                      )
                    }
                    disabled={
                      secondLocked ||
                      survivorLost
                    }
                  >
                    <option value="">
                      -- Select Team --
                    </option>

                    {allTeams.map(
                      (team) => {
                        const isUsed =
                          previousPickMap[
                            team
                              .trim()
                              .toLowerCase()
                          ] || false;

                        return (
                          <option
                            key={team}
                            value={team}
                            disabled={
                              isUsed ||
                              survivorLost
                            }
                            style={
                              isUsed
                                ? {
                                    color:
                                      "gray",
                                  }
                                : {}
                            }
                          >
                            {team}{" "}
                            {isUsed
                              ? "(used)"
                              : ""}
                          </option>
                        );
                      }
                    )}
                  </select>
                </td>
              </tr>
            )}

            {games.some(isSecondSubmitGame) && (
              <tr>
                <td
                  colSpan={5}
                  className="p-3"
                >
                  <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 rounded-lg bg-white border p-3">
                    <span className="font-semibold">
                      {hasCustomSecondGroups
                        ? (
                            gameCountdowns[finalSecondGroup?.[0]?.id] ||
                            "Kickoff time TBD"
                          )
                        : (
                            timeSecond || "Kickoff time TBD"
                          )}
                    </span>

                    <button
                      onClick={() => onSubmitSecond()}
                      disabled={
                        games.some(
                          (game) =>
                            isSecondSubmitGame(game) && game.addSubmitButton
                        )
                          ? isSecondSubmitGroupButtonDisabled(
                              secondSubmitGroups.length - 1
                            )
                          : secondLocked
                      }
                      className={`px-4 py-2 rounded font-semibold text-white transition
                        ${
                          (
                            games.some(
                              (game) =>
                                isSecondSubmitGame(game) && game.addSubmitButton
                            )
                              ? isSecondSubmitGroupButtonDisabled(
                                  secondSubmitGroups.length - 1
                                )
                              : secondLocked
                          )
                            ? "bg-gray-400 cursor-not-allowed"
                            : "bg-blue-500 hover:bg-blue-600 active:bg-blue-700"
                        }`}
                    >
                      Submit Rest of Picks
                    </button>
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>

        {/* ===== MOBILE CARDS ===== */}

        <div className="md:hidden space-y-4">
          {games.map(
            (game, idx) => {
              const locked =
                isFirstSubmitGame(game)
                  ? isFirstSubmitGameLocked(game)
                  : isInternationalGame(game)
                  ? internationalLocked
                  : isSecondSubmitGameLocked(game);

                const lastInternationalIndex =
                  Math.max(
                    ...games.map(
                      (g, i) =>
                        isInternationalGame(g)
                          ? i
                          : -1
                    )
                  );

    return (
                <React.Fragment
                  key={game.id}
                >
                  <div className="bg-white p-3 rounded shadow">
                    <div className="font-semibold">
                      {game.teams[0]} at{" "}
                      {game.teams[1]}
                    </div>

                    <div>
                      Day: {game.displayDay.startsWith("Sun Intl") ? (
                        <>
                          Day: Sun <span className="font-bold">Intl {game.location}</span>
                        </>
                      ) : (
                        <>Day: {game.displayDay}</>
                      )}
                    </div>
                    

                    {game.dbEnabled && (
                      <>
                        <div className="text-sm font-semibold mt-2">
                          Drive-By
                        </div>

                        {DBToggle(
                          game,
                          locked
                        )}
                      </>
                    )}

                    {game.pointSpread?.length > 0 && (
                    <>
                    <div className="text-sm font-semibold mt-2">
                      Disruptor Point Spread
                    </div>

                    <select
                        className={`border rounded p-1 w-full mt-2 ${
                          pointSpreadSelection[
                            game.id
                          ]
                            ? "bg-yellow-200"
                            : ""
                        }`}
                        value={
                          pointSpreadSelection[
                            game.id
                          ] || ""
                        }
                        onChange={(e) =>
                          handlePointSpreadChange(
                            game.id,
                            e.target.value
                          )
                        }
                        disabled={locked}
                      >
                        <option value="">
                          -- Disruptor Point Spread --
                        </option>

                        {getPointSpreadOptions(
                          game
                        ).map(
                          (option) => (
                            <option
                              key={
                                option.value
                              }
                              value={
                                option.value
                              }
                            >
                              {option.label}
                            </option>
                          )
                        )}
                      </select>
                      </>
                    )}

                    <select
                      className={`border rounded p-1 w-full mt-2 ${
                        selectedTeams[
                          game.id
                        ]
                          ? "bg-yellow-200"
                          : ""
                      }`}
                      value={
                        selectedTeams[
                          game.id
                        ] || ""
                      }
                      onChange={(e) =>
                        handleSelectChange(
                          game.id,
                          e.target.value,
                          game.dbTeam
                        )
                      }
                      disabled={
                      locked ||
                      (isSecondSubmitGame(game) &&
                        secondSubmitLockedGames.includes(
                          String(game.id)
                        ))
                    }
                    >
                      <option value="">
                        {isSecondSubmitGame(game) &&
                          secondSubmitLockedGames.includes(
                            String(game.id)
                          )
                            ? "Game locked"
                            : "-- Select Team --"}
                      </option>

                      {game.teams.map(
                        (team) => (
                          <option
                            key={team}
                            value={team}
                          >
                            {team}
                          </option>
                        )
                      )}
                    </select>
                  </div>

                  {isFirstSubmitGame(game) &&
                    isLastGameInFirstSubmitGroup(game.id) && (
                    <div className="bg-white p-3 rounded shadow flex flex-col gap-3">
                      <span className="font-semibold">
                        {getFirstSubmitGroupCountdown(game.id)}
                      </span>

                      <button
                        onClick={() =>
                          onSubmitFirst(
                            getFirstSubmitGroupIndex(game.id)
                          )
                        }
                        disabled={isFirstSubmitGroupButtonDisabled(
                          getFirstSubmitGroupIndex(game.id)
                        )}
                        className={`w-full px-4 py-2 rounded font-semibold text-white transition
                          ${
                            isFirstSubmitGroupButtonDisabled(
                              getFirstSubmitGroupIndex(game.id)
                            )
                              ? "bg-gray-400 cursor-not-allowed"
                              : "bg-green-500 hover:bg-green-600 active:bg-green-700"
                          }`}
                      >
                        {`Submit Game ${getFirstSubmitGroupIndex(game.id) + 1}`}
                      </button>
                    </div>
                  )}
                  {idx === lastInternationalIndex && (
                    <div className="bg-white p-3 rounded shadow flex flex-col gap-3">
                      <span className="font-semibold">
                        {timeInternational || "Kickoff time TBD"}
                      </span>

                      <button
                        onClick={onSubmitInternational}
                        disabled={internationalLocked}
                        className={`w-full px-4 py-2 rounded font-semibold text-white transition
                          ${
                            internationalLocked
                              ? "bg-gray-400 cursor-not-allowed"
                              : "bg-orange-500 hover:bg-orange-600 active:bg-orange-700"
                          }`}
                      >
                        Submit International Game
                      </button>
                    </div>
                  )}

                  {isSecondSubmitGame(game) &&
                    isLastGameInSecondSubmitGroup(game.id) &&
                    getSecondSubmitGroupIndex(game.id) <
                      secondSubmitGroups.length - 1 && (
                      <div className="bg-white p-3 rounded shadow flex flex-col gap-3">
                        <span className="font-semibold">
                          {getSecondSubmitGroupCountdown(game.id)}
                        </span>

                        <button
                          onClick={() =>
                            onSubmitSecond(getSecondSubmitGroupIndex(game.id))
                          }
                          disabled={isSecondSubmitGroupButtonDisabled(
                            getSecondSubmitGroupIndex(game.id)
                          )}
                          className={`w-full px-4 py-2 rounded font-semibold text-white transition
                            ${
                              isSecondSubmitGroupButtonDisabled(
                                getSecondSubmitGroupIndex(game.id)
                              )
                                ? "bg-gray-400 cursor-not-allowed"
                                : "bg-blue-500 hover:bg-blue-600 active:bg-blue-700"
                            }`}
                        >
                          {`Submit Game ${getSecondSubmitGroupIndex(game.id) + 1}`}
                        </button>
                      </div>
                  )}

                </React.Fragment>
              );
            }
          )}

          {!survivorLost && (
            <div className="bg-white p-3 rounded shadow">
              <div className="font-semibold mb-2">
                Survivor Pick:
              </div>

              <select
                className={`border rounded p-1 w-full ${
                  survivorPick
                    ? "bg-yellow-200"
                    : ""
                } ${
                  secondLocked ||
                  survivorLost
                    ? "opacity-60 cursor-not-allowed"
                    : ""
                }`}
                value={survivorPick}
                onChange={(e) =>
                  setSurvivorPick(
                    e.target.value
                  )
                }
                disabled={
                  secondLocked ||
                  survivorLost
                }
              >
                <option value="">
                  -- Select Team --
                </option>

                {allTeams.map(
                  (team) => {
                    const isUsed =
                      previousPickMap[
                        team
                          .trim()
                          .toLowerCase()
                      ] || false;

                    return (
                      <option
                        key={team}
                        value={team}
                        disabled={
                          isUsed ||
                          survivorLost
                        }
                        style={
                          isUsed
                            ? {
                                color:
                                  "gray",
                              }
                            : {}
                        }
                      >
                        {team}{" "}
                        {isUsed
                          ? "(used)"
                          : ""}
                      </option>
                    );
                  }
                )}
              </select>
            </div>
          )}

          {games.some(isSecondSubmitGame) && (
            <div className="bg-white p-3 rounded shadow flex flex-col gap-3">
              <span className="font-semibold">
                {hasCustomSecondGroups
                  ? (
                      gameCountdowns[finalSecondGroup?.[0]?.id] ||
                      "Kickoff time TBD"
                    )
                  : (
                      timeSecond || "Kickoff time TBD"
                    )}
              </span>

              <button
                onClick={() => onSubmitSecond()}
                disabled={
                  games.some(
                    (game) =>
                      isSecondSubmitGame(game) && game.addSubmitButton
                  )
                    ? isSecondSubmitGroupButtonDisabled(
                        secondSubmitGroups.length - 1
                      )
                    : secondLocked
                }
                className={`w-full px-4 py-2 rounded font-semibold text-white transition
                  ${
                    (
                      games.some(
                        (game) =>
                          isSecondSubmitGame(game) && game.addSubmitButton
                      )
                        ? isSecondSubmitGroupButtonDisabled(
                            secondSubmitGroups.length - 1
                          )
                        : secondLocked
                    )
                      ? "bg-gray-400 cursor-not-allowed"
                      : "bg-blue-500 hover:bg-blue-600 active:bg-blue-700"
                  }`}
              >
                Submit Rest of Picks
              </button>
            </div>
          )}
        </div>
      </div>

      <WarningModal
        isOpen={warnOpen}
        messages={warnMessages}
        onClose={() => setWarnOpen(false)}
      />

      <ConfirmationModal
        isOpen={confirmOpen}
        message={confirmMsg}
        onClose={() => setConfirmOpen(false)}
      />
    </div>
  );

}