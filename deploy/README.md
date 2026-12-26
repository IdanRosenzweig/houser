# Run and deploy Houser

[Back to Houser](../README.md)

| File | What it is for |
| --- | --- |
| [start_mac.command](start_mac.command), [start_windows.cmd](start_windows.cmd), [start_linux.sh](start_linux.sh) | Start Houser on this computer |
| [server.cjs](server.cjs) | The server they start. It hands out the page and jam room codes |
| [standalone.cjs](standalone.cjs) | Builds `dist/houser.html`, all of Houser in one file |
| [site.cjs](site.cjs) | Builds `dist/site`, the folder to put online |
| [Dockerfile](Dockerfile), [Dockerfile.dockerignore](Dockerfile.dockerignore) | The page and its server as a container |
| [render.yaml](render.yaml) | Describes the container to Render |

## On your computer

[Node](https://nodejs.org) 22 or later runs the server. No packages are needed. Without Node the start files open the page itself, which plays the same music but has no jam room codes.

- **Mac:** double-click `start_mac.command`. If macOS will not open a copy you downloaded, allow it under **System Settings**, **Privacy & Security**.
- **Windows:** double-click `start_windows.cmd`. If Windows warns about a copy you downloaded, choose **More info**, then **Run anyway**.
- **Linux:** run `sh deploy/start_linux.sh`. Many file managers also offer **Run as a Program** in the menu of the file.

Each opens Houser in the browser, for this computer only. Close the window or press Control-C to stop it. If port 8080 is taken, the next free one is used.

These commands are the same on all three, from the project's folder:

| Command | What it does |
| --- | --- |
| `npm start` | The same as the start file |
| `npm run share` | Runs Houser for your network too and prints the addresses. Browsers allow the microphone only on localhost or HTTPS, so **Record voice** does not work on the others |
| `npm run build` | Makes `dist/houser.html` and `dist/site` |
| `npm run deploy` | Builds `dist/site` and uploads it to Cloudflare Pages |
| `npm run docker` | Builds the container |
| `npm test` | Runs the tests |

**For a computer without the project or Node,** copy `dist/houser.html` to it and open that file in a browser. It works on any system.

## Online

A deployed Houser is public: anyone with the address can open it. It keeps no accounts or data, and each visitor's settings, votes and AI key stay in their own browser. The page itself is about 0.3 MB and opens at once. The first Play downloads the instruments and the voices of the first song, about 3 to 6 MB, and the other voices follow while the music plays, about 32 MB in all. A model on your own computer has to accept requests from the new address: for Ollama, name it in `OLLAMA_ORIGINS`.

### Online as a web page

[Cloudflare Pages](https://pages.cloudflare.com) is the simplest. It is free, does not sleep and has no limit on visits. Jam works by message but without room codes.

1. Run `npm run build`.
2. In the [Cloudflare dashboard](https://dash.cloudflare.com), open **Workers & Pages**, then **Create application**, **Get started** and **Drag and drop your files**.
3. Name the project and drop the `dist/site` folder on the page. Choose **Deploy site**.

To update it, build again and choose **Create a new deployment** in the project. Or do it from the terminal. This is needed once, and skip the second line if you made a project named `houser` in the dashboard:

```bash
npx wrangler login
npx wrangler pages project create houser --production-branch main
```

After that `npm run deploy` is enough. For another project name, change it in [package.json](../package.json). Any other host of static files takes the same folder.

### Online with room codes

The container holds the page and its server, so jams get room codes. On [Render](https://render.com):

1. Push this repository to GitHub.
2. In Render choose **New**, then **Blueprint**, connect the repository and pick the branch.
3. Enter `deploy/render.yaml` as the **Blueprint Path** and choose **Deploy Blueprint**. From then on every push to that branch deploys.

The free plan sleeps after 15 minutes without visitors, takes about a minute to wake and includes 5 GB of traffic a month, which is about 150 first visits. A returning browser downloads only what has changed.

On a Linux or Windows server with Docker, from the project's folder:

```bash
npm run docker
docker run -d --restart unless-stopped -p 8080:8080 --name houser houser
```

Without npm, the first line is `docker build -f deploy/Dockerfile -t houser .` Houser then runs on port 8080 and comes back when Docker starts again. Put it behind HTTPS on the internet. The server also takes its port and address from `PORT` and `HOST`.

Rooms are kept in memory, so run one instance. A restart ends open rooms but not jams that are already connected.
