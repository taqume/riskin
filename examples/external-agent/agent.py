"""RISKIN external algorithm. All amounts are atomic. No blockchain signing."""
import argparse
import json
import os
import re
import time
import uuid
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit
from urllib.request import Request, build_opener, HTTPRedirectHandler, ProxyHandler


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


http = build_opener(ProxyHandler({}), NoRedirect())


def call(route, payload=None):
    headers = {"Authorization": "Bearer " + token, "Content-Type": "application/json"}
    data = None if payload is None else json.dumps(payload).encode()
    request = Request(endpoint + route, data=data, headers=headers)
    with http.open(request, timeout=30) as response:
        return json.load(response)


def decide(context, controlled):
    # Buy at most one tUSDC at the configured limit, then hold.
    amount = min((controlled or 1) * 1_000_000, *(int(context[k]) for k in ("cash", "remainingBudget", "maxBuy")))
    if not amount or not int(context["remainingTrades"]) or not context["buyOut"]:
        return "WAIT", 0, "Budget, liquidity or trade limit"
    if controlled:
        return "BUY", amount, "Controlled one-shot algorithm test"
    if int(context["base"]) == 0 and int(context["buyOut"]) >= 990_000_000_000_000_000:
        return "BUY", amount, "Unit quote at least 0.99 tMON and no existing position"
    return "WAIT", 0, "Position open or unit quote below threshold"


def cycle(controlled):
    call("heartbeat", {})
    context = call("context")
    if context["state"] != "ACTIVE" or not int(context["startsAt"]) <= int(context["at"]) < int(context["endsAt"]):
        raise SystemExit("No active authorization")
    action, amount, reason = decide(context, controlled)
    request_id = uuid.uuid4().hex
    print("Sending", action, amount, request_id, flush=True)
    call("decisions", dict(snapshotId=context["snapshotId"], requestId=request_id,
                           market=context["market"], action=action,
                           amountInAtomic=str(amount), reason=reason))
    print('RECEIVED', flush=True)
    for attempt in range(25):
        if attempt and attempt % 10 == 0:
            call("heartbeat", {})
        rows = call("history")["decisions"]
        job = next((row for row in rows if row["requestId"] == request_id), None)
        if job and job["status"] not in ("PENDING", "RECEIVED", "SIGNING", "SUBMITTED"):
            print(job["status"], job.get("hash", ""), flush=True)
            if job["status"] not in ("WAITING", "CONFIRMED", "DECISION"):
                raise SystemExit("Review history before continuing")
            return
        time.sleep(2)
    raise SystemExit("Status uncertain. Inspect history before retrying.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    modes = parser.add_mutually_exclusive_group()
    modes.add_argument("--controlled-buy", action="store_true")
    modes.add_argument("--watch", action="store_true")
    parser.add_argument("--amount", type=int, help="Controlled buy cap in whole tUSDC")
    args = parser.parse_args()
    if args.amount is not None and (not args.controlled_buy or args.amount <= 0):
        parser.error("--amount requires --controlled-buy and a positive whole amount")
    origin = os.getenv("RISKIN_URL", "http://127.0.0.1:8789")
    vault = os.getenv("RISKIN_VAULT", "")
    token = os.getenv("RISKIN_TOKEN", "")
    url = urlsplit(origin)
    if (not re.fullmatch(r"0x[0-9a-fA-F]{40}", vault) or not re.fullmatch(r"[0-9a-f]{64}", token)
            or not url.hostname or url.username or url.password or url.query or url.fragment
            or url.path not in ("", "/") or not (url.scheme == "https" or
            (url.scheme == "http" and url.hostname in ("localhost", "127.0.0.1")))):
        raise SystemExit("Check RISKIN_URL, RISKIN_VAULT and RISKIN_TOKEN")
    endpoint = origin.rstrip("/") + "/api/v1/agents/" + vault + "/"
    try:
        while True:
            cycle((args.amount or 1) if args.controlled_buy else None)
            if not args.watch:
                break
            time.sleep(30)
    except HTTPError as exc:
        raise SystemExit(f"API error {exc.code}. Check credential, vault, limits and history.") from None
    except (URLError, OSError, ValueError, KeyError, TypeError):
        raise SystemExit("Unavailable or invalid API response. Check history before retrying.") from None
