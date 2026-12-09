# Cron Generator & Explainer

## Steps
1. Choose the **Format**: Unix (crontab), Kubernetes, GitHub Actions, AWS EventBridge or Quartz.
2. Type or paste a cron expression, or click a common schedule. It's explained in plain English straight away.
3. Edit it field by field under **Build it field by field** if you prefer.
4. Check **Next 10 runs** (in your local time or UTC), and **The same schedule in other formats** to copy it for another system.

## Example
Every 15 minutes during working hours, Monday to Friday:
```try #expr
*/15 9-17 * * 1-5
```

## Good to know
- Switching the format converts your expression, for example `0 9 * * 1-5` in Unix becomes `cron(0 9 ? * MON-FRI *)` in AWS EventBridge.
- AWS EventBridge and Quartz need `?` in one of the two day fields, number weekdays 1-7 from Sunday, and allow `L` (last), `W` (nearest weekday) and `#` (nth weekday). Quartz also has seconds.
- GitHub Actions and AWS EventBridge rules always run in UTC; the notes under the explanation say which time zone each format uses.
- In Unix cron, if both day-of-month and day-of-week are set, the job runs when **either** matches, a common surprise; the notes point this out.
- Paste a GitHub workflow line like `- cron: '30 5 * * 1'` as it is: the quotes are ignored.

## Questions
### Why does my GitHub Actions schedule run late or not at all?
GitHub runs scheduled workflows at most every 5 minutes, delays them when busy, and turns them off on public repositories after 60 days without activity.
### What does "This schedule never runs" mean?
The fields can't all match, like 30 February.
