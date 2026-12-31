<script lang="ts">
	import { fireworks } from '#lib/new-year/fireworks.js';

	/** Fireworks behind the words and the pictures of a page. They never take a press. */
	let { paused }: { paused: boolean } = $props();

	let seconds = 0;

	function draw(canvas: HTMLCanvasElement) {
		const context = canvas.getContext('2d')!;
		const scale = Math.min(2, devicePixelRatio);
		const { clientWidth: width, clientHeight: height } = canvas;
		if (
			canvas.width !== Math.round(width * scale) ||
			canvas.height !== Math.round(height * scale)
		) {
			canvas.width = Math.round(width * scale);
			canvas.height = Math.round(height * scale);
		}
		context.setTransform(scale, 0, 0, scale, 0, 0);
		context.clearRect(0, 0, width, height);
		const cell = width < 700 ? 20 : 30;
		const [columns, rows] = [Math.ceil(width / cell), Math.ceil(height / cell)];
		const reach = (Math.min(width, height) * 0.26) / cell;
		fireworks(seconds, { columns, rows, every: 1.2, reach }, (column, row, color, bright) => {
			const side = cell * 0.88 * (0.5 + bright * 0.5);
			const [x, y] = [(column + 0.5) * cell - side / 2, (row + 0.5) * cell - side / 2];
			// Faint enough to read the words over it.
			context.globalAlpha = Math.min(0.45, bright * 0.8);
			context.fillStyle = color;
			context.beginPath();
			context.roundRect(x, y, side, side, side * 0.27);
			context.fill();
		});
	}

	/** The browser stops it by itself while nobody looks at the tab. */
	function run(canvas: HTMLCanvasElement) {
		if (paused) return;
		let last = performance.now();
		let frame = requestAnimationFrame(function next(now) {
			frame = requestAnimationFrame(next);
			// 30 times a second is enough, and is kinder to the battery.
			if (now - last < 30) return;
			seconds += Math.min(0.1, (now - last) / 1000);
			last = now;
			draw(canvas);
		});
		return () => cancelAnimationFrame(frame);
	}
</script>

<canvas
	data-new-year-fireworks
	aria-hidden="true"
	class="pointer-events-none fixed inset-0 -z-10 size-full"
	{@attach run}
></canvas>
