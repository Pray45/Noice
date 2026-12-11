import express from "express";
import {
  browseAlbum,
  browseArtist,
  browsePlaylist,
  chartsFeed,
  deleteStoredSong,
  getLyrics,
  homeFeed,
  listHistory,
  listStoredSongs,
  newReleasesFeed,
  proxyFetch,
  radioQueue,
  recordHistory,
  searchCatalog,
  searchSuggestions,
  serveStoredAudioFile,
  serveStoredCoverFile,
  storeSong,
  streamAudio,
} from "../controllers/musicController.js";

const musicRouter = express.Router();

musicRouter.get("/home", homeFeed);
musicRouter.get("/charts", chartsFeed);
musicRouter.get("/new-releases", newReleasesFeed);
musicRouter.get("/search", searchCatalog);
musicRouter.get("/suggestions", searchSuggestions);
musicRouter.get("/album/:id", browseAlbum);
musicRouter.get("/artist/:id", browseArtist);
musicRouter.get("/playlist/:id", browsePlaylist);
musicRouter.get("/radio/:id", radioQueue);
musicRouter.get("/stream/:id", streamAudio);
musicRouter.get("/file/:filename", serveStoredAudioFile);
musicRouter.get("/cover/:filename", serveStoredCoverFile);
musicRouter.get("/lyrics", getLyrics);

musicRouter.get("/stored", listStoredSongs);
musicRouter.post("/store", storeSong);
musicRouter.delete("/stored/:id", deleteStoredSong);

musicRouter.post("/history", recordHistory);
musicRouter.get("/history", listHistory);
musicRouter.post("/proxy", proxyFetch);

export default musicRouter;
