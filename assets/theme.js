/* Shop5 Premium Commerce — theme JavaScript
   Vanilla JS, no dependencies. Custom elements + small global helpers. */

(function () {
  'use strict';

  /* ------------------------------------------------------------------ *
   * Helpers
   * ------------------------------------------------------------------ */

  function fetchConfig(type) {
    return {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/' + (type || 'json')
      }
    };
  }

  function trapBody(lock) {
    document.body.style.overflow = lock ? 'hidden' : '';
  }

  /* Refresh the cart drawer section + header cart bubble after any cart change. */
  function refreshCart(openDrawer) {
    var drawer = document.getElementById('CartDrawer');

    var sectionFetch = drawer
      ? fetch(window.location.pathname + '?section_id=cart-drawer').then(function (r) { return r.text(); })
      : Promise.resolve(null);

    var cartFetch = fetch(window.routes.cart_url + '.js').then(function (r) { return r.json(); });

    return Promise.all([sectionFetch, cartFetch]).then(function (results) {
      var sectionHtml = results[0];
      var cart = results[1];

      if (drawer && sectionHtml) {
        var parsed = new DOMParser().parseFromString(sectionHtml, 'text/html');
        var fresh = parsed.getElementById('CartDrawer');
        if (fresh) {
          var wasOpen = drawer.classList.contains('is-open');
          drawer.innerHTML = fresh.innerHTML;
          drawer.classList.toggle('is-empty', fresh.classList.contains('is-empty'));
          if (wasOpen || openDrawer) {
            drawer.classList.add('is-open');
            drawer.setAttribute('aria-hidden', 'false');
            trapBody(true);
          }
        }
      }

      var cartIcon = document.getElementById('cart-icon-bubble');
      if (cartIcon) {
        var bubble = cartIcon.querySelector('.header__cart-count');
        if (cart.item_count > 0) {
          if (!bubble) {
            bubble = document.createElement('span');
            bubble.className = 'header__cart-count';
            bubble.setAttribute('aria-hidden', 'true');
            cartIcon.appendChild(bubble);
          }
          bubble.textContent = cart.item_count;
        } else if (bubble) {
          bubble.remove();
        }
      }

      if (openDrawer && drawer) {
        drawer.classList.add('is-open');
        drawer.setAttribute('aria-hidden', 'false');
        trapBody(true);
      }

      return cart;
    });
  }

  /* ------------------------------------------------------------------ *
   * Drawers (menu drawer, cart drawer, generic)
   * ------------------------------------------------------------------ */

  function openDrawer(drawer) {
    drawer.classList.add('is-open');
    drawer.setAttribute('aria-hidden', 'false');
    trapBody(true);
  }

  function closeDrawer(drawer) {
    drawer.classList.remove('is-open');
    drawer.setAttribute('aria-hidden', 'true');
    trapBody(false);
  }

  document.addEventListener('click', function (event) {
    var opener = event.target.closest('[data-drawer-open]');
    if (opener) {
      var target = document.getElementById(opener.getAttribute('data-drawer-open'));
      if (target) {
        event.preventDefault();
        openDrawer(target);
        opener.setAttribute('aria-expanded', 'true');
      }
      return;
    }

    var closer = event.target.closest('[data-drawer-close]');
    if (closer) {
      var drawer = closer.closest('.drawer');
      if (drawer) closeDrawer(drawer);
      return;
    }

    /* Collection filters sidebar (mobile) */
    var sidebarOpen = event.target.closest('[data-sidebar-open]');
    if (sidebarOpen) {
      var sidebar = document.getElementById('CollectionSidebar');
      if (sidebar) {
        sidebar.classList.add('is-open');
        trapBody(true);
      }
      return;
    }
    var sidebarClose = event.target.closest('[data-sidebar-close]');
    var sidebarEl = document.getElementById('CollectionSidebar');
    if (sidebarEl && (sidebarClose || (event.target === sidebarEl && sidebarEl.classList.contains('is-open')))) {
      sidebarEl.classList.remove('is-open');
      trapBody(false);
      return;
    }

    /* Cart icon opens the drawer when drawer mode is active */
    var cartIcon = event.target.closest('#cart-icon-bubble');
    if (cartIcon && document.getElementById('CartDrawer')) {
      event.preventDefault();
      openDrawer(document.getElementById('CartDrawer'));
      return;
    }

    /* Address form toggles */
    var addressToggle = event.target.closest('[data-address-toggle]');
    if (addressToggle) {
      var panel = document.getElementById(addressToggle.getAttribute('data-address-toggle'));
      if (panel) panel.hidden = !panel.hidden;
      return;
    }

    /* Confirm-before-submit buttons (address delete) */
    var confirmBtn = event.target.closest('[data-confirm-message]');
    if (confirmBtn && !window.confirm(confirmBtn.getAttribute('data-confirm-message'))) {
      event.preventDefault();
    }

    /* Close open header dropdowns when clicking outside */
    document.querySelectorAll('.header__dropdown-details[open]').forEach(function (details) {
      if (!details.contains(event.target)) details.removeAttribute('open');
    });
  });

  document.addEventListener('keyup', function (event) {
    if (event.key !== 'Escape') return;
    document.querySelectorAll('.drawer.is-open').forEach(closeDrawer);
    var sidebar = document.getElementById('CollectionSidebar');
    if (sidebar && sidebar.classList.contains('is-open')) {
      sidebar.classList.remove('is-open');
      trapBody(false);
    }
  });

  /* ------------------------------------------------------------------ *
   * Cart line updates (drawer + cart page) — event delegation so the
   * handlers survive drawer re-renders.
   * ------------------------------------------------------------------ */

  function changeCartLine(line, quantity, container) {
    var body = JSON.stringify({ line: line, quantity: quantity });
    return fetch(window.routes.cart_change_url, Object.assign(fetchConfig(), { body: body }))
      .then(function (response) { return response.json(); })
      .then(function () {
        if (container && container.closest('.cart-page')) {
          window.location.reload();
        } else {
          refreshCart(false);
        }
      })
      .catch(function () {
        window.alert(window.cartStrings.error);
      });
  }

  document.addEventListener('click', function (event) {
    var removeBtn = event.target.closest('[data-cart-remove]');
    if (removeBtn) {
      event.preventDefault();
      changeCartLine(parseInt(removeBtn.dataset.index, 10), 0, removeBtn);
    }
  });

  document.addEventListener('change', function (event) {
    var input = event.target;
    if (input.matches('.quantity__input') && input.dataset.index) {
      var quantity = Math.max(0, parseInt(input.value, 10) || 0);
      changeCartLine(parseInt(input.dataset.index, 10), quantity, input);
    }
  });

  /* ------------------------------------------------------------------ *
   * <quantity-input> — +/- buttons
   * ------------------------------------------------------------------ */

  customElements.define('quantity-input', class extends HTMLElement {
    connectedCallback() {
      this.input = this.querySelector('input');
      this.addEventListener('click', this.onButtonClick.bind(this));
    }

    onButtonClick(event) {
      var button = event.target.closest('button[name]');
      if (!button || !this.input) return;
      event.preventDefault();
      var value = parseInt(this.input.value, 10) || 1;
      var min = parseInt(this.input.min, 10) || 1;
      this.input.value = button.name === 'plus' ? value + 1 : Math.max(min, value - 1);
      this.input.dispatchEvent(new Event('change', { bubbles: true }));
    }
  });

  /* ------------------------------------------------------------------ *
   * <product-form> — AJAX add to cart
   * ------------------------------------------------------------------ */

  customElements.define('product-form', class extends HTMLElement {
    connectedCallback() {
      this.form = this.querySelector('form');
      if (!this.form) return;
      this.submitButton = this.form.querySelector('[name="add"]');
      this.form.addEventListener('submit', this.onSubmit.bind(this));
    }

    onSubmit(event) {
      event.preventDefault();
      if (!this.submitButton || this.submitButton.disabled) return;

      var originalText = this.submitButton.querySelector('span');
      var previousLabel = originalText ? originalText.textContent : '';
      this.submitButton.setAttribute('disabled', 'disabled');
      if (originalText) originalText.textContent = window.variantStrings.addToCart + '…';

      var config = {
        method: 'POST',
        headers: { Accept: 'application/javascript', 'X-Requested-With': 'XMLHttpRequest' },
        body: new FormData(this.form)
      };

      fetch(window.routes.cart_add_url, config)
        .then(function (response) { return response.json(); })
        .then(function (response) {
          if (response.status) {
            window.alert(response.description || window.cartStrings.error);
            return;
          }
          refreshCart(true);
        })
        .catch(function () {
          window.alert(window.cartStrings.error);
        })
        .finally(function () {
          this.submitButton.removeAttribute('disabled');
          if (originalText) originalText.textContent = previousLabel;
        }.bind(this));
    }
  });

  /* ------------------------------------------------------------------ *
   * <variant-picker> — option chips → variant resolution
   * ------------------------------------------------------------------ */

  customElements.define('variant-picker', class extends HTMLElement {
    connectedCallback() {
      var dataScript = this.querySelector('script[type="application/json"]');
      if (!dataScript) return;
      this.variants = JSON.parse(dataScript.textContent);
      this.sectionId = this.dataset.section;
      this.productUrl = this.dataset.url;
      this.addEventListener('change', this.onVariantChange.bind(this));
    }

    selectedOptions() {
      return Array.from(this.querySelectorAll('fieldset')).map(function (fieldset) {
        var checked = fieldset.querySelector('input:checked');
        return checked ? checked.value : null;
      });
    }

    onVariantChange() {
      var options = this.selectedOptions();
      var variant = this.variants.find(function (v) {
        return v.options.every(function (option, index) { return option === options[index]; });
      });
      this.updateForm(variant);
    }

    updateForm(variant) {
      var section = document.getElementById('MainContent');
      var form = document.getElementById('ProductForm-' + this.sectionId);
      var button = form ? form.querySelector('[name="add"]') : null;
      var buttonText = button ? button.querySelector('span') : null;

      if (!variant) {
        if (button) {
          button.setAttribute('disabled', 'disabled');
          if (buttonText) buttonText.textContent = window.variantStrings.unavailable;
        }
        return;
      }

      var idInput = form ? form.querySelector('input[name="id"]') : null;
      if (idInput) {
        idInput.value = variant.id;
        idInput.disabled = false;
      }

      if (button) {
        if (variant.available) {
          button.removeAttribute('disabled');
          if (buttonText) buttonText.textContent = window.variantStrings.addToCart;
        } else {
          button.setAttribute('disabled', 'disabled');
          if (buttonText) buttonText.textContent = window.variantStrings.soldOut;
        }
      }

      /* Update URL without reloading */
      window.history.replaceState({}, '', this.productUrl + '?variant=' + variant.id);

      /* Re-render price + sku from the server so money formatting stays correct */
      var self = this;
      fetch(this.productUrl + '?variant=' + variant.id + '&section_id=' + this.sectionId)
        .then(function (r) { return r.text(); })
        .then(function (html) {
          var parsed = new DOMParser().parseFromString(html, 'text/html');
          ['price-' + self.sectionId, 'Sku-' + self.sectionId].forEach(function (id) {
            var source = parsed.getElementById(id);
            var destination = document.getElementById(id);
            if (source && destination) destination.innerHTML = source.innerHTML;
          });
          var newImage = parsed.getElementById('ProductMainImage-' + self.sectionId);
          var currentImage = document.getElementById('ProductMainImage-' + self.sectionId);
          if (newImage && currentImage && newImage.getAttribute('src') !== currentImage.getAttribute('src')) {
            currentImage.setAttribute('src', newImage.getAttribute('src'));
            currentImage.setAttribute('srcset', newImage.getAttribute('srcset') || '');
          }
        });
    }
  });

  /* ------------------------------------------------------------------ *
   * <product-recommendations> — lazy-loaded related products
   * ------------------------------------------------------------------ */

  customElements.define('product-recommendations', class extends HTMLElement {
    connectedCallback() {
      if (this.children.length > 0) return;
      var self = this;
      var observer = new IntersectionObserver(function (entries) {
        if (!entries[0].isIntersecting) return;
        observer.disconnect();
        fetch(self.dataset.url)
          .then(function (r) { return r.text(); })
          .then(function (html) {
            var parsed = new DOMParser().parseFromString(html, 'text/html');
            var recommendations = parsed.querySelector('product-recommendations');
            if (recommendations && recommendations.innerHTML.trim().length) {
              self.innerHTML = recommendations.innerHTML;
            }
          });
      }, { rootMargin: '0px 0px 400px 0px' });
      observer.observe(this);
    }
  });

  /* ------------------------------------------------------------------ *
   * Product gallery thumbnails + tabs
   * ------------------------------------------------------------------ */

  document.addEventListener('click', function (event) {
    var thumb = event.target.closest('.product__thumbnail');
    if (thumb) {
      var gallery = thumb.closest('.product__gallery');
      var main = gallery ? gallery.querySelector('.product__main-media img') : null;
      if (main) {
        main.setAttribute('src', thumb.dataset.mediaSrc);
        main.removeAttribute('srcset');
        gallery.querySelectorAll('.product__thumbnail--active').forEach(function (el) {
          el.classList.remove('product__thumbnail--active');
        });
        thumb.classList.add('product__thumbnail--active');
      }
      return;
    }

    var tab = event.target.closest('.product-tabs__tab');
    if (tab) {
      var tabs = tab.closest('.product-tabs');
      tabs.querySelectorAll('.product-tabs__tab').forEach(function (el) {
        var isActive = el === tab;
        el.classList.toggle('product-tabs__tab--active', isActive);
        el.setAttribute('aria-selected', isActive ? 'true' : 'false');
      });
      tabs.querySelectorAll('[data-tab-panel]').forEach(function (panel) {
        panel.hidden = panel.dataset.tabPanel !== tab.dataset.tab;
      });
    }
  });

  /* ------------------------------------------------------------------ *
   * <facet-filters-form> — auto-apply filters
   * ------------------------------------------------------------------ */

  customElements.define('facet-filters-form', class extends HTMLElement {
    connectedCallback() {
      this.form = this.querySelector('form');
      if (!this.form) return;
      this.debounceTimer = null;
      this.form.addEventListener('input', this.onInput.bind(this));
      this.form.addEventListener('submit', this.onSubmit.bind(this));
    }

    onInput(event) {
      var isText = event.target.type === 'number' || event.target.type === 'text';
      window.clearTimeout(this.debounceTimer);
      this.debounceTimer = window.setTimeout(this.apply.bind(this), isText ? 600 : 80);
    }

    onSubmit(event) {
      event.preventDefault();
      this.apply();
    }

    apply() {
      var params = new URLSearchParams(new FormData(this.form));
      /* Drop empty params so URLs stay clean */
      var cleaned = new URLSearchParams();
      params.forEach(function (value, key) {
        if (value !== '') cleaned.append(key, value);
      });
      window.location.href = window.location.pathname + '?' + cleaned.toString();
    }
  });

  /* Sort select — preserves active filters */
  document.addEventListener('change', function (event) {
    if (!event.target.matches('[data-sort-select]')) return;
    var params = new URLSearchParams(window.location.search);
    params.set('sort_by', event.target.value);
    window.location.href = window.location.pathname + '?' + params.toString();
  });

  /* ------------------------------------------------------------------ *
   * Address country/province selects
   * ------------------------------------------------------------------ */

  document.querySelectorAll('[data-address-country-select]').forEach(function (countrySelect) {
    var formId = countrySelect.dataset.formId;
    var provinceSelect = document.getElementById('AddressProvince_' + formId);
    var provinceContainer = document.getElementById('AddressProvinceContainer_' + formId);
    if (!provinceSelect || !provinceContainer) return;

    function updateProvinces() {
      var option = countrySelect.options[countrySelect.selectedIndex];
      var raw = option ? option.getAttribute('data-provinces') : null;
      var provinces = raw ? JSON.parse(raw) : [];
      provinceSelect.innerHTML = '';
      if (!provinces.length) {
        provinceContainer.style.display = 'none';
        return;
      }
      provinces.forEach(function (province) {
        var opt = document.createElement('option');
        opt.value = province[0];
        opt.textContent = province[1];
        provinceSelect.appendChild(opt);
      });
      var defaultProvince = provinceSelect.dataset.default;
      if (defaultProvince) provinceSelect.value = defaultProvince;
      provinceContainer.style.display = '';
    }

    var defaultCountry = countrySelect.dataset.default;
    if (defaultCountry) countrySelect.value = defaultCountry;
    countrySelect.addEventListener('change', updateProvinces);
    updateProvinces();
  });
})();
