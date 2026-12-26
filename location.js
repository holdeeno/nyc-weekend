(function () {
  var button = document.getElementById("use-location");
  var statusEl = document.getElementById("location-status");
  var summaryEl = document.getElementById("location-summary");
  var current = null;

  function setStatus(message) {
    statusEl.textContent = message;
  }

  function toRad(value) {
    return (value * Math.PI) / 180;
  }

  function haversineMeters(lat1, lng1, lat2, lng2) {
    var earth = 6371000;
    var dLat = toRad(lat2 - lat1);
    var dLng = toRad(lng2 - lng1);
    var a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * earth * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function walkingEstimate(meters) {
    var walkMeters = meters * 1.25;
    var minutes = Math.max(1, Math.round(walkMeters / 80));
    var miles = walkMeters / 1609.344;
    var distanceText =
      miles < 0.1
        ? Math.round(walkMeters * 3.28084) + " ft"
        : miles.toFixed(miles < 10 ? 1 : 0) + " mi";
    return {
      meters: walkMeters,
      minutes: minutes,
      label: distanceText + " · about " + minutes + " min walk",
    };
  }

  function directionsUrl(destination, origin) {
    var url =
      "https://www.google.com/maps/dir/?api=1&destination=" +
      encodeURIComponent(destination) +
      "&travelmode=walking";
    if (origin) {
      url += "&origin=" + encodeURIComponent(origin.lat + "," + origin.lng);
    }
    return url;
  }

  function updateDirections(origin) {
    var links = document.querySelectorAll("a.directions");
    for (var i = 0; i < links.length; i += 1) {
      var link = links[i];
      var destination = link.getAttribute("data-destination");
      if (!destination) continue;
      link.setAttribute("href", directionsUrl(destination, origin));
    }
  }

  function collectStops() {
    var nodes = document.querySelectorAll("[data-stop]");
    var stops = [];
    for (var i = 0; i < nodes.length; i += 1) {
      var node = nodes[i];
      var lat = Number(node.getAttribute("data-lat"));
      var lng = Number(node.getAttribute("data-lng"));
      var name = node.getAttribute("data-name");
      if (!name || !isFinite(lat) || !isFinite(lng)) continue;
      stops.push({
        node: node,
        name: name,
        lat: lat,
        lng: lng,
        film: node.hasAttribute("data-film") || Boolean(node.closest("[data-film]")),
      });
    }
    return stops;
  }

  function filmStopElement(stop) {
    return stop.node.closest("[data-film]") || stop.node;
  }

  function renderDistances(origin) {
    var stops = collectStops();
    var ranked = [];
    var films = [];

    for (var i = 0; i < stops.length; i += 1) {
      var stop = stops[i];
      var estimate = walkingEstimate(
        haversineMeters(origin.lat, origin.lng, stop.lat, stop.lng)
      );
      ranked.push({ stop: stop, estimate: estimate });
      if (stop.film) films.push({ stop: stop, estimate: estimate });

      var distanceEl = filmStopElement(stop).querySelector(".distance");
      if (distanceEl) {
        distanceEl.hidden = false;
        distanceEl.textContent = "About " + estimate.label + " from you.";
      }
    }

    ranked.sort(function (a, b) {
      return a.estimate.meters - b.estimate.meters;
    });
    films.sort(function (a, b) {
      return a.estimate.meters - b.estimate.meters;
    });

    var filmCards = document.querySelectorAll("[data-film]");
    for (var j = 0; j < filmCards.length; j += 1) {
      filmCards[j].classList.remove("closest");
    }

    var html = "";
    if (ranked.length) {
      html +=
        "<p>Closest stop: <strong>" +
        ranked[0].stop.name +
        "</strong> · " +
        ranked[0].estimate.label +
        ".</p>";
    }
    if (films.length) {
      html +=
        "<p>Closest film shop: <strong>" +
        films[0].stop.name +
        "</strong> · " +
        films[0].estimate.label +
        ".</p>";
      html += "<ul>";
      for (var k = 0; k < films.length; k += 1) {
        html +=
          "<li>" +
          films[k].stop.name +
          ": " +
          films[k].estimate.label +
          "</li>";
      }
      html += "</ul>";
      filmStopElement(films[0].stop).classList.add("closest");
    }

    summaryEl.hidden = html === "";
    summaryEl.innerHTML = html;
  }

  function applyLocation(position) {
    current = {
      lat: position.coords.latitude,
      lng: position.coords.longitude,
    };
    updateDirections(current);
    renderDistances(current);
    button.disabled = false;
    button.textContent = "Update my location";
    setStatus("Location is on. Distances are approximate walking estimates, kept on this device.");
  }

  function explainError(error) {
    button.disabled = false;
    button.textContent = current ? "Update my location" : "Use my location";
    if (!error) {
      setStatus("Location is unavailable right now. You can still open Maps or directions.");
      return;
    }
    switch (error.code) {
      case error.PERMISSION_DENIED:
        setStatus("Location permission was denied. You can still open Maps or directions from the current-location links.");
        break;
      case error.POSITION_UNAVAILABLE:
        setStatus("This device could not determine a location. You can still open Maps or directions.");
        break;
      case error.TIMEOUT:
        setStatus("Finding your location timed out. Try again, or open directions and let Maps use your location.");
        break;
      default:
        setStatus("Location is unavailable right now. You can still open Maps or directions.");
        break;
    }
  }

  function requestLocation() {
    if (!window.isSecureContext) {
      setStatus("Location needs a secure connection (HTTPS). Open this page from its public https link.");
      return;
    }
    if (!navigator.geolocation) {
      setStatus("This browser does not support location. You can still open Maps or directions.");
      return;
    }

    button.disabled = true;
    button.textContent = "Finding you…";
    setStatus("Waiting for location permission…");

    navigator.geolocation.getCurrentPosition(applyLocation, explainError, {
      enableHighAccuracy: true,
      timeout: 12000,
      maximumAge: 30000,
    });
  }

  if (button) {
    button.addEventListener("click", requestLocation);
  }
})();
