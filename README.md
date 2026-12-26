# One More Test

**A charging-system agent for the moment before you order a part.**

The engine is running. The battery reads 12.05 V. Would you order an alternator? I work on agricultural machinery, and that is exactly the kind of decision I want to slow down. One More Test plans the next measurement, explains what each outcome would mean, and changes its plan after every probe.

![Virtual charging bench with a battery, alternator, six test points and a multimeter](bench.png)

## Try the first case

1. Choose **Run agent** to watch the entire session, or take it one test at a time.
2. In case 01, the positive path A to P loses 2.10 V. The short section J to P accounts for only 0.05 V.
3. That leaves **2.05 V across A to J**. Check the output cable before committing to a replacement alternator.
4. Simulate the repair and see the battery reading rise to 14.05 V. Save the report or explore another case.

You can also select any two sockets manually. Choose the red probe first. Reverse the order to reverse the sign. Try case 02 with the same starting voltage and watch the plan diverge.

## Run locally

Requires Python 3.10 or later. No package installation, API subscription or hardware is needed.

```sh
python3 -m unittest discover -s tests
python3 server.py
```

Open [the local bench](http://127.0.0.1:8080). In another terminal, `python3 smoke.py` checks all six scenarios over HTTP. Alternatively `python3 preview.py` opens a free local port in the default browser. Choose English or Bulgarian in the header.

## What makes the decision

- The simulator models six nodes at fixed potentials for each of five single faults and a healthy baseline. A reading is the potential at the red probe minus the potential at the black probe. Values are integer hundredths of a volt.
- The planner receives only the observations and the fieldbook. It keeps hypotheses compatible with coarse signed voltage bands, then partitions those hypotheses by each available test. It minimizes **the cost of the next test plus the weighted cost of resolving each possible outcome**, recursively. Results are memoized for the current plan.
- The supplied fieldbook has 30 fictional jobs. A battery reading of 12.05 V leaves five possibilities. The first recommended test costs 12 modeled seconds, and the expected total remaining cost is 34 seconds. With the supplied data case 01 takes two additional tests totaling 31 seconds. The animation plays faster.
- Any manual reading triggers replanning. The conclusion shows arithmetic when the observed readings support it. The model also has a stopping rule. Low output alone cannot identify a bad regulator, belt, excitation circuit or internal component.

## The Fly Sprites connector

On a configured Sprite, `memory.py` discovers a **Custom API connector** called `omt-fieldbook` through `sprite-env connectors find`. The connector targets GitHub's REST API. The server requests only `GET /repos/<owner>/<repo>/contents/fieldbook/repairs.json` through the returned gateway. There is no GitHub credential in the browser or in the app. No user-supplied URL or shell command is executed.

The file controls both the prior frequencies and the cost of each test. To reproduce a change of strategy, set `closed_jobs.return` to 200 in a test copy. The first probe moves from A → P to N → E. The tests verify this effect without network access.

The footer and `/api/status` show the data source. A valid live response includes the short GitHub file revision. Successful reads are cached for five minutes. Failed refreshes retry after 45 seconds. The app marks stale data as `cached`, a failed first read as `fallback` and an unconfigured bench as `sample`.

### Deploy to a dedicated Sprite

Use a fresh private repository named `one-more-test` under your signed-in GitHub profile, a dedicated Sprite of the same name in your personal Fly organization, and the GitHub CLI and Fly CLI on Linux. For the Custom API connector use `https://api.github.com`, a short-lived fine-grained GitHub token restricted to that repository with read-only Contents and Metadata permissions, and the Bearer header. Enter the token only in Fly's connector settings. Restrict its Sprite access to the project. Verify the granted scope before deploying.

```sh
fly sprites connectors find omt-fieldbook -o personal -s one-more-test
bash private.sh
bash check.sh
```

`private.sh` checks the private repository, commits only the explicit file list to an empty repository and uploads only the runtime to the Sprite. If the remote differs it stops. It sets a monthly Sprite spend limit of USD 0.30 before credits, sets the URL to private, enables one-minute auto-idle and registers the `http` service on port 8080. It replaces that named service. Check your plan and credit expiry before deploying. It does not publish the repository or submit a contest entry.

For a separate deployment, set `HOST=0.0.0.0`, `PORT=8080`, `OMT_BOOK_REPO=owner/repo` and optionally `OMT_CONNECTOR=omt-fieldbook` on the service, then run `python3 server.py`. Use `python3 smoke.py --live` inside the Sprite to require a real connector response.

## Scope

All examples are synthetic training cases. The fixed voltage bands, job counts, simulated repairs and times are teaching assumptions. Real vehicles can have several simultaneous faults, variable control strategies and other hazards. Use the applicable manufacturer's procedures for actual diagnosis.

Built for [Fly.io Hack-mas](https://fly.io/hackmas/). [Connector documentation](https://docs.fly.io/sprites/sprites-2/connectors) · [GitHub Contents API](https://docs.github.com/en/rest/repos/contents#get-repository-content)
