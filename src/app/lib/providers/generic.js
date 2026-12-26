(function(App) {
  'use strict';
  var cache = (App.Providers._cache = {});
  var registry = (App.Providers._registry = {});

  App.Providers.Generic = require('butter-provider');

  function updateProviderLanguage (language, contentLanguage, contentLangOnly = false) {
    for (let provider in cache) {
      if (cache[provider] && cache[provider].hasOwnProperty('language')) {
        cache[provider].language = language;
      }
      if (cache[provider] && cache[provider].hasOwnProperty('contentLanguage')) {
        cache[provider].contentLanguage = contentLanguage;
      }
      if (cache[provider] && cache[provider].hasOwnProperty('contentLangOnly')) {
        cache[provider].contentLangOnly = contentLangOnly;
      }
    }
  }

  function delProvider(name) {
    if (cache[name]) {
      win.info('Delete provider cache:', name);
      return delete cache[name];
    }
  }

  function installProvider(PO) {
    var name = PO.prototype.config ? PO.prototype.config.name : null;

    if (!name) {
      return win.error(PO, PO.prototype.config, 'doesn\'t have a name');
    }

    if (registry[name]) {
      return win.error(
        'double definition of',
        name,
        PO,
        PO.prototype.config,
        'is the same as',
        registry[name]
      );
    }

    registry[name] = PO;

    return name;
  }

  function getProviderFromRegistry(name) {
    return registry[name];
  }

  function getProvider(name) {
    if (!name) {
      /* XXX(xaiki): this is for debug purposes, will it bite us later ? */
      /* XXX(vankasteelj): it did. */
      win.error(
        'asked for an empty provider, this should never happen, dumping provider cache and registry',
        cache,
        registry
      );
      return cache;
    }

    var config = App.Providers.Generic.parseArgs(name);

    if (cache[name]) {
      return cache[name];
    }

    var provider = getProviderFromRegistry(config.name);

    if (!provider) {
      if (installProvider(require('butter-provider-' + config.name))) {
        win.warn(
          'I loaded',
          config.name,
          'from npm but you didn\'t add it to your package.json'
        );
        provider = getProviderFromRegistry(config.name);
      } else {
        win.error('couldn\'t find provider', config.name);
        return null;
      }
    }

    win.info('Spawning new provider:', name, config);
    var p = (cache[name] = new provider(config));

    //HACK(xaiki): set the provider name in the returned object.
    p.name = name;
    return p;
  }

  // Point the provider of a tab at the given server(s). The provider is
  // recreated so nothing it memoized from the previous server is reused.
  function setProviderServer (type, server) {
    const key = Settings.providers[type].uri[0];
    // YTS mirrors use a different API schema than the Popcorn Time API ones
    const isYts = type === 'movie' && server.includes('://yts');

    delete cache[key];
    if (isYts) {
      delete cache['YTSApi'];
      cache[key] = getProvider('YTSApi');
    }
    getProvider(key).setApiUrls(server);
  }

  function updateProviderConnection (moviesServer, seriesServer, animeServer, proxy) {
    moviesServer ? setProviderServer('movie', moviesServer) : null;
    seriesServer ? setProviderServer('tvshow', seriesServer) : null;
    animeServer ? setProviderServer('anime', animeServer) : null;
    updateProviderLanguage(Settings.language, Settings.contentLanguage || Settings.language, Settings.contentLangOnly);
    for (let provider in cache) {
      cache[provider].proxy = proxy;
    }
  }

  // Use the servers currently set, without restarting the app. Tabs without a
  // custom server use the automatically updated ones, same as on startup.
  function applyServers () {
    const auto = Settings.dhtEnable && Settings.dhtInfo ? Settings.dhtInfo.server : '';
    updateProviderConnection(
      Settings.customMoviesServer || auto,
      Settings.customSeriesServer || auto,
      Settings.customAnimeServer || auto,
      Settings.proxyServer
    );
    App.vent.trigger('servers:changed');
  }

  App.Providers.get = getProvider;
  App.Providers.delete = delProvider;
  App.Providers.install = installProvider;
  App.Providers.updateConnection = updateProviderConnection;
  App.Providers.applyServers = applyServers;
  App.Providers.updateLanguage = updateProviderLanguage;

  App.Providers.getFromRegistry = getProviderFromRegistry;
})(window.App);
