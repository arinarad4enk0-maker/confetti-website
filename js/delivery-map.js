// Яндекс Карты: зоны доставки с подсказками при наведении
document.addEventListener('DOMContentLoaded', () => {
    const deliveryMapContainer = document.getElementById('delivery-map');
    const pickupMapContainer = document.getElementById('pickup-map');

    if (deliveryMapContainer) ymaps.ready(initDeliveryMap);
    if (pickupMapContainer) ymaps.ready(initPickupMap);
});

function initDeliveryMap() {
    const map = new ymaps.Map('delivery-map', {
        center: [59.9343, 30.3351],
        zoom: 10,
        controls: ['zoomControl']
    });

    function createEllipse(center, radiusX, radiusY, numPoints = 36) {
        const coordinates = [];
        for (let i = 0; i <= numPoints; i++) {
            const angle = (2 * Math.PI * i) / numPoints;
            const lat = center[0] + radiusY * Math.sin(angle);
            const lng = center[1] + radiusX * Math.cos(angle);
            coordinates.push([lat, lng]);
        }
        return coordinates;
    }

    const zones = [
        {
            name: 'Ленобласть',
            price: 700,
            color: '#FFD4A3',
            center: [59.9343, 30.3351],
            radiusX: 0.28,
            radiusY: 0.22,
            hintText: 'Ленобласть — 700 ₽'
        },
        {
            name: 'Спальные районы',
            price: 400,
            color: '#FFF4A3',
            center: [59.9343, 30.3351],
            radiusX: 0.15,
            radiusY: 0.12,
            hintText: 'Спальные районы — 400 ₽'
        },
        {
            name: 'Центр',
            price: 200,
            color: '#A3FFB3',
            center: [59.9343, 30.3351],
            radiusX: 0.05,
            radiusY: 0.04,
            hintText: 'Центр — 200 ₽'
        }
    ];

    zones.forEach(zone => {
        const ellipseCoords = createEllipse(zone.center, zone.radiusX, zone.radiusY);

        const polygon = new ymaps.Polygon([ellipseCoords], {}, {
            fillColor: zone.color,
            fillOpacity: 0.15,
            strokeColor: '#CC0000',
            strokeWidth: 2,
            strokeStyle: 'solid'
        });

        polygon.properties.set({
            balloonContentHeader: `<strong>Зона: ${zone.name}</strong>`,
            balloonContentBody: `Стоимость доставки: <b>${zone.price} ₽</b>`,
            hintContent: zone.hintText
        });

        map.geoObjects.add(polygon);
    });

    const placemark = new ymaps.Placemark([59.9343, 30.3351], {
        balloonContent: '<strong>Кондитерская "Конфетти"</strong><br>Невский проспект, д. 100'
    }, {
        preset: 'islands#redDotIcon'
    });

    map.geoObjects.add(placemark);
    placemark.balloon.open();
}

function initPickupMap() {
    const pickupMap = new ymaps.Map('pickup-map', {
        center: [59.9343, 30.3351],
        zoom: 15,
        controls: ['zoomControl']
    });

    const placemark = new ymaps.Placemark([59.9343, 30.3351], {
        balloonContent: '<strong>Кондитерская "Конфетти"</strong><br>Невский проспект, д. 100'
    }, {
        preset: 'islands#redDotIcon'
    });

    pickupMap.geoObjects.add(placemark);
    placemark.balloon.open();
}