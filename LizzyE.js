/*

LizzyE draws to a canvas with the id "canvas"

the following are entries in the global variable "game"

calls: an array of functions that will be called before every render

texts: a table of textures (javascript images, must be loaded)

d2: an array of 2d triangles / models / quads. renders on top of 3d

d3: an array of 3d triangles / models / quads. pixels behind already drawn
	pixels will be discarded, even if the closer pixel is transparent.

matrix2: row major homogeneous matrix to apply to d2 vertexes

matrix3: row major homogeneous matrix to apply to d3 vertexes

genText: creates a texture and puts it into texts after loading
parameters for loading a url:
(
	name,
	url
)
parameters for procedurally generating a trixel texture:
(
	name,
	side length,
	function that takes a trixel coordinate [x, y] and returns a css color
		string
)
parameters for procedurally generating a pixel texture:
(
	name,
	width,
	height,
	function that takes a pixel coordinate [x, y] and returns a css color
		string
)

pixToTrix: maps pixel coordinates to trixel coordinates
input and output: ([u, v], side length) => [u, v]

trixToPix: maps trixel coordinates to pixel coordinates
input and output: ([u, v], side length) => [u, v]

triangles / quads are stored as:
{
	vertex: [row major vertex positions],
	uv: [row major uv coordinates],
	matrix: [optional row major homogeneous matrix applied to vertexes],
	mode: 0/empty=linear 1=pixels 2=trixels 3=linear quad 4=pixel quad,
	texture: name of texture (empty for no texture),
	color: number for color in format 0xRRGGBBAA (empty for no coloring)
}
quads automatically extrapolate the fourth vertex based on the first three
you can append additional triangle vertexes and uvs (not quads)
you can append additional matrices which will draw copies of the vertexes

pixel coordinates are mapped as:
	0, 0 bottom left
	0, 1 top left
	1, 0 bottom right
	1, 1 top right
trixel coordinates are mapped as:
	0, 0 bottom left
	0, 1 top left
	1, 0.5 middle right
trixel coordinates perfectly map to a pixel texture of the same side length and
	are automatically mapped when reading a pixel texture
trixel coordinates repeat in a triangle pattern and the coordinates of left
	pointing triangles are rotated 180 degrees

*/

game =
{
	calls: [],
	texts: {},
	d2: [],
	d3: [],
	matrix2: [1, 0, 0, 0, 1, 0, 0, 0, 1],
	matrix3: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
	genText: (name, x, y, z, image) =>
	{
		image = new Image();
		image.onload = () => game.texts[name] = image;
		typeof(x) == "string" ? image.src = x
		: (
			((canvas, context, width, height, f) =>
			{
				canvas = document.createElement("canvas");
				context = canvas.getContext("2d");
				width = x;
				height = typeof(y) == "number" ? y : x;
				f = typeof(y) == "number" ? z : uv => y(game.pixToTrix(uv, x));
				canvas.width = width;
				canvas.height = height;
				Array(width).fill(0).forEach((_, i) =>
				(
					Array(height).fill(0).forEach((_, j) =>
					(
						context.fillStyle =
							f([(i + .5) / width, (j + .5) / height]),
						context.fillRect(i, height - j - 1, 1, 1)
					))
				));
				image.src = canvas.toDataURL();
			}
			)()
		);
	},
	trixToPix: (uv, size, quot, rem) =>
	(
		uv = [uv[0], uv[1] - uv[0] / 2],
		uv = [uv[0] - Math.floor(uv[0]), uv[1] - Math.floor(uv[1])],
		uv[0] + uv[1] > 1 && (uv = [1 - uv[0], 1 - uv[1]]),
		quot = [Math.floor(uv[0] * size), Math.floor(uv[1] * size)],
		rem = [uv[0] * size - Math.floor(uv[0] * size),
			uv[1] * size - Math.floor(uv[1] * size)],
		uv = [quot[0] * 2 + rem[0] + rem[1], quot[1] + rem[1]],
		uv = [(Math.floor(uv[0]) + .5) / size,
			(Math.floor(uv[1]) + .5) / size],
		uv[0] + uv[1] > 1 && (uv = [1 - uv[1], uv[0] + uv[1] * 2 - 1]),
		uv
	),
	pixToTrix: (uv, size, uvw) =>
	(
		uv = [uv[0] - Math.floor(uv[0]), uv[1] - Math.floor(uv[1])],
		uv = [(Math.floor(uv[0] * size) + .5) / size,
			(Math.floor(uv[1] * size) + .5) / size],
		uv[0] + uv[1] > 1 && (uv = [uv[0] * 2 + uv[1] - 1, 1 - uv[0]]),
		uvw = [uv[0] / 2, uv[1], 1 - uv[0] / 2 - uv[1]],
		uvw = [(Math.floor(uvw[0] * size) + 0.5) / size,
			(Math.floor(uvw[1] * size) + 0.5) / size,
			(Math.floor(uvw[2] * size) + 0.5) / size],
		uvw = uvw.map(x => x + (1 - uvw.reduce((x, y) => x + y)) / 3),
		uv = [uvw[0], uvw[1] + uvw[0] / 2],
		uv
	)
};

((v, gl, vertex, fragment) =>
{
	v = {};
	gl = canvas.getContext("webgl2", {antialias: false});
	vertex = d =>
	`
		attribute vec${d}	a_position;
		attribute vec2		a_uv;
		varying vec2		v_uv;
		uniform mat${d + 1}	u_view;
		uniform mat${d + 1}	u_shape;

		void	main(void)
		{
			${d == 3 ? `` : `	vec3	position;`}

			${d == 2
				? `
					position = u_view * u_shape * vec3(a_position, 1.);
					gl_Position = vec4(position.xy, 0., position.z);
				`
				: `	gl_Position = u_view * u_shape * vec4(a_position, 1.);`
			}
			v_uv = a_uv;
		}
	`;
	fragment = d =>
	`
		precision mediump float;

		varying vec2		v_uv;
		uniform vec2		u_size;
		uniform sampler2D	u_texture;
		uniform vec4		u_color;
		uniform bool		u_tri;
		uniform bool		u_tex;
		uniform bool		u_col;

		vec2	trixel_to_pixel(vec2 uv)
		{
			vec2	quot;
			vec2	rem;

			uv = float(uv.x + uv.y > 1.) + uv
				* (1. - float(uv.x + uv.y > 1.) * 2.);
			quot = floor(uv * u_size);
			rem = mod(uv * u_size, 1.);
			uv = quot * vec2(2., 1.) + rem + vec2(rem.y, 0.);
			uv = (floor(uv) + .5) / u_size;
			uv = uv + vec2(-(uv.x + uv.y - 1.), uv.x + uv.y - 1.)
				* float(uv.x + uv.y > 1.);
			return (uv);
		}

		void	main(void)
		{
			vec4	col;
			vec2	uv;

			col = vec4(1., 1., 1., 1.);
			if (u_tex)
			{
				uv = v_uv;
				if (u_tri)
					uv = uv + vec2(0., -uv.x / 2.);
				uv = mod(uv, 1.);
				if (u_tri)
					uv = trixel_to_pixel(uv);
				uv = vec2(uv.x, 1. - uv.y);
				col = texture2D(u_texture, uv);
			}
			if (u_col)
				col *= u_color;
			gl_FragColor = vec4(col.rgb, 1.) * col.a;
		}
	`;
	v.textures = [{}, {}, {}, {}, {}];
	v.modes = {};

	v.loadtexture = (name, mode, texture) =>
	{
		texture = gl.createTexture();
		v.textures[mode][name] = texture;
		gl.bindTexture(gl.TEXTURE_2D, texture);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S,
			gl.CLAMP_TO_EDGE);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T,
			gl.CLAMP_TO_EDGE);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER,
			mode == 0 || mode == 2 ? gl.LINEAR : gl.NEAREST);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER,
			mode == 0 || mode == 2 ? gl.LINEAR : gl.NEAREST);
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA,
			gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));
		gl.bindTexture(gl.TEXTURE_2D, texture);
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA,
			gl.UNSIGNED_BYTE, game.texts[name]);
	};

	v.gettexture = (name, mode) =>
	(
		v.textures[mode][name]
			|| (v.loadtexture(name, mode), v.textures[mode][name])
	);

	v.loadprogram = (d, mode) =>
	{
		mode = {};
		v.modes[d] = mode;
		mode.program = gl.createProgram(),
		mode.vertex = gl.createShader(gl.VERTEX_SHADER),
		gl.shaderSource(mode.vertex, vertex(d));
		gl.compileShader(mode.vertex);
		gl.attachShader(mode.program, mode.vertex);
		mode.fragment = gl.createShader(gl.FRAGMENT_SHADER)
		gl.shaderSource(mode.fragment, fragment(d));
		gl.compileShader(mode.fragment);
		gl.attachShader(mode.program, mode.fragment);
		gl.linkProgram(mode.program);
		gl.useProgram(mode.program);
		mode.uv = gl.getAttribLocation(mode.program, "a_uv");
		mode.uvbuffer = gl.createBuffer();
		gl.enableVertexAttribArray(mode.uv);
		mode.position = gl.getAttribLocation(mode.program, "a_position");
		mode.positionbuffer = gl.createBuffer();
		gl.enableVertexAttribArray(mode.position);
		mode.view = gl.getUniformLocation(mode.program, "u_view");
		mode.shape = gl.getUniformLocation(mode.program, "u_shape");
		mode.size = gl.getUniformLocation(mode.program, "u_size");
		mode.color = gl.getUniformLocation(mode.program, "u_color");
		mode.tri = gl.getUniformLocation(mode.program, "u_tri");
		mode.tex = gl.getUniformLocation(mode.program, "u_tex");
		mode.col = gl.getUniformLocation(mode.program, "u_col");
	};

	{
		gl.enable(gl.BLEND);
		gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
		[2, 3].forEach(x => v.loadprogram(x));
	};

	v.render = () =>
	{
		(
			canvas.width != canvas.clientWidth
			|| canvas.height != canvas.clientHeight
		)
		&& (
			canvas.width = canvas.clientWidth,
			canvas.height = canvas.clientHeight,
			gl.viewport(0, 0, canvas.width, canvas.height)
		);
		[3, 2].map(d => [d, v.modes[d]]).forEach(([d, mode]) =>
		{
			d == 2 ? gl.disable(gl.DEPTH_TEST) : gl.enable(gl.DEPTH_TEST);
			gl.useProgram(mode.program);
			gl[`uniformMatrix${d + 1}fv`](mode.view, true, game[`matrix${d}`]);
			game["d" + d].forEach(x =>
			{
				gl.bindBuffer(gl.ARRAY_BUFFER, mode.positionbuffer);
				gl.bufferData(
					gl.ARRAY_BUFFER, new Float32Array(
					(x.mode || 0) <= 2 ? x.vertex
					: [
						...x.vertex,
						x.vertex[d * 2]
							+ x.vertex[d] - x.vertex[0],
						x.vertex[d * 2 + 1]
							+ x.vertex[d + 1] - x.vertex[1],
						d == 2 ? undefined : x.vertex[d * 2 + 2]
							+ x.vertex[d + 2] - x.vertex[2]
					]),
					gl.STATIC_DRAW);
				gl.vertexAttribPointer(
					mode.position, d, gl.FLOAT, false, 0, 0);
				gl.bindBuffer(gl.ARRAY_BUFFER, mode.uvbuffer);
				gl.bufferData(
					gl.ARRAY_BUFFER, new Float32Array(
					(x.mode || 0) <= 2 ? x.uv
					: [
						...x.uv,
						x.uv[4] + x.uv[2] - x.uv[0],
						x.uv[5] + x.uv[3] - x.uv[1]
					]),
					gl.STATIC_DRAW);
				gl.vertexAttribPointer(mode.uv, 2, gl.FLOAT, false, 0, 0);
				x.texture && game.texts[x.texture]
				&& (
					gl.bindTexture(
						gl.TEXTURE_2D, v.gettexture(x.texture, x.mode || 0)),
					gl.uniform2fv(
						mode.size,
						[
							game.texts[x.texture].width,
							game.texts[x.texture].height
						])
				);
				x.color && gl.uniform4fv(
					mode.color,
					[
						(x.color >> 24) % 256 / 256,
						(x.color >> 16) % 256 / 256,
						(x.color >> 8) % 256 / 256,
						x.color % 256 / 256
					]);
				gl.uniform1i(mode.tri, x.mode == 2);
				gl.uniform1i(mode.tex, !!(x.texture && game.texts[x.texture]));
				gl.uniform1i(mode.col, !!x.color);
				Array(x.matrix ? x.matrix.length / (d + 1) ** 2 : 1).fill(0)
				.forEach((_, i) =>
				{
					gl[`uniformMatrix${d + 1}fv`](mode.shape, true,
						x.matrix ? x.matrix.slice(
							i * (d + 1) ** 2, (i + 1) * (d + 1) ** 2)
						: Array((d + 1) ** 2).fill(0).map((x, i) =>
							i % (d + 2) == 0 ? 1 : 0));
					gl.drawArrays(
						(x.mode || 0) <= 2 ? gl.TRIANGLES : gl.TRIANGLE_STRIP,
						0,
						((x.mode || 0) >= 3 ? 4 : 3)
							* (x.vertex.length / (3 * d)));
				});
			});
		});
	};

	(f => f(f)(0)(0))(f => t2 => t1 =>
	(
		game.calls.forEach(call => call((t1 - t2) / 1000)),
		v.render(),
		requestAnimationFrame(f(f)(t1)))
	);
}
)();
